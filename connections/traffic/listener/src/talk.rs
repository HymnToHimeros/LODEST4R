//! Reads one conversation between the game and its server. The library finds the key at the sign-in, but it forgets the key as soon
//! as a single message doesn't fit it, and then nothing more can be read until the game starts again. So the key is worked out from
//! the first long message it could read, and from then on every message is read here, whatever the one before it was.

use std::{collections::HashMap, time::{Duration, Instant}};

use auto_artifactarium::{GameCommand, GamePacket, GameSniffer};
use lodest4r_ear::mend::udp;

/// The header of a piece with the four bytes this game adds.
const HEAD: usize = 32;
/// After so many bytes the key begins again.
const LONG: usize = 4096;

pub struct Reader {
    sniffer: GameSniffer,
    /// The keys everybody's sign-in begins with.
    first: HashMap<u16, Vec<u8>>,
    key: Option<Vec<u8>>,
    /// The message that isn't complete yet, for each side.
    open: HashMap<u16, Vec<u8>>,
    /// Looking for the key takes the processor a while. If it is never found, looking again for each message would cost the game time.
    tries: u32,
}

impl Reader {
    pub fn new(keys: &HashMap<u16, Vec<u8>>) -> Self {
        Self { sniffer: GameSniffer::new().set_initial_keys(keys.clone()), first: keys.clone(), key: None, open: HashMap::new(), tries: 0 }
    }

    /// The messages that are complete with this packet, and how many more there were that couldn't be read.
    pub fn read(&mut self, packet: &[u8]) -> (Vec<GameCommand>, u32) {
        let whole = self.whole(packet);
        if let Some(key) = &self.key {
            let read: Vec<_> = whole.iter().map(|m| open(key, m)).collect();
            let unread = read.iter().filter(|m| m.is_none()).count();
            return (read.into_iter().flatten().collect(), unread as u32);
        }
        if self.tries >= 12 { return (vec![], whole.len() as u32) }
        let clock = Instant::now();
        let Some(GamePacket::Commands(commands)) = self.sniffer.receive_packet(packet.to_vec()) else { return (vec![], whole.len() as u32) };
        if !commands.is_empty() { self.tries = 0; } else if clock.elapsed() > Duration::from_millis(150) { self.tries += 1; }
        self.key = commands.iter().find_map(|c| whole.iter().find_map(|m| self.key_of(m, c)));
        let unread = whole.len().saturating_sub(commands.len()) as u32;
        (commands, unread)
    }

    /// Puts the pieces together. They come in order and without holes.
    fn whole(&mut self, packet: &[u8]) -> Vec<Vec<u8>> {
        let mut done = vec![];
        let Some((from, _, mut inside)) = udp(packet) else { return done };
        let side = self.open.entry(from).or_default();
        while let Some(long) = inside.get(24..28).and_then(|b| b.try_into().ok()).map(|b| u32::from_le_bytes(b) as usize) {
            let Some(piece) = inside.get(HEAD..HEAD + long) else { break };
            side.extend(piece);
            if inside[9] == 0 { done.push(std::mem::take(side)); }
            inside = &inside[HEAD + long..];
        }
        done
    }

    /// What was sent and what it says give away the key, if there is enough of it. The keys of the sign-in don't count.
    fn key_of(&self, sent: &[u8], says: &GameCommand) -> Option<Vec<u8>> {
        if sent.len() < LONG || sent.len() != says.proto_data.len() + 12 { return None }
        let plain = [&[0x45, 0x67][..], &says.command_id.to_be_bytes(), &says.header_len.to_be_bytes(), &says.data_len.to_be_bytes(), &says.proto_data, &[0x89, 0xab]].concat();
        let key: Vec<u8> = sent.iter().zip(&plain).take(LONG).map(|(a, b)| a ^ b).collect();
        (open(&key, sent).is_some() && !self.first.values().any(|k| k[..] == key[..])).then_some(key)
    }
}

/// A message that begins, ends and is as long as it should be.
fn open(key: &[u8], sent: &[u8]) -> Option<GameCommand> {
    let m: Vec<u8> = sent.iter().zip(key.iter().cycle()).map(|(a, b)| a ^ b).collect();
    let end = m.len().checked_sub(2).filter(|n| *n >= 10)?;
    if m[..2] != [0x45, 0x67] || m[end..] != [0x89, 0xab] { return None }
    let (head, body) = (u16::from_be_bytes([m[4], m[5]]), u32::from_be_bytes([m[6], m[7], m[8], m[9]]));
    (usize::from(head) + body as usize == end - 10).then(|| GameCommand { command_id: u16::from_be_bytes([m[2], m[3]]), header_len: head, data_len: body, proto_data: m[10..end].to_vec() })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn packet(key: &[u8], number: &mut u32, body: &[u8]) -> Vec<u8> {
        let mut m = [&[0x45, 0x67, 0x12, 0x34, 0, 0][..], &(body.len() as u32).to_be_bytes(), body, &[0x89, 0xab]].concat();
        m.iter_mut().enumerate().for_each(|(i, b)| *b ^= key[i % key.len()]);
        let count = m.chunks(1200).count();
        let mut all = vec![];
        for (i, part) in m.chunks(1200).enumerate() {
            all.extend([&7u32.to_le_bytes()[..], &9u32.to_le_bytes(), &[81, (count - 1 - i) as u8, 0, 1, 0, 0, 0, 0]].concat());
            for n in [*number, 0, part.len() as u32] { all.extend(n.to_le_bytes()); }
            all.extend([1, 2, 3, 4]);
            all.extend(part);
            *number += 1;
        }
        let long = |n: usize| (n as u16).to_be_bytes();
        [&[0; 12][..], &[8, 0, 0x45, 0], &long(all.len() + 28), &[0, 0, 0, 0, 64, 17, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2], &22101u16.to_be_bytes(), &long(5000), &long(all.len() + 8), &[0, 0], &all].concat()
    }

    #[test]
    fn one_message_that_does_not_fit_costs_only_itself() {
        let key: Vec<u8> = (0..4096u32).map(|i| (i * 7 + i / 256 + 3) as u8).collect();
        let odd: Vec<u8> = key.iter().map(|b| b ^ 0x5a).collect();
        let mut r = Reader::new(&[(u16::from_be_bytes([key[0], key[1]]), key.clone())].into());
        let mut n = 0;
        assert_eq!(r.read(&packet(&key, &mut n, &[1; 9000])).0.len(), 1);
        // This is still the key everybody begins with, so the one of this player is yet to be found.
        assert!(r.key.is_none());
        r.first.clear();
        assert_eq!(r.read(&packet(&key, &mut n, &[2; 9000])).0.len(), 1);
        assert_eq!(r.key.as_deref(), Some(&key[..]));
        let (got, unread) = r.read(&packet(&odd, &mut n, b"strange"));
        assert_eq!((got.len(), unread), (0, 1));
        let (got, unread) = r.read(&packet(&key, &mut n, b"later"));
        assert_eq!((got[0].proto_data.as_slice(), got[0].command_id, unread), (&b"later"[..], 0x1234, 0));
    }
}
