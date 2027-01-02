//! The game cuts its messages into numbered pieces, and this listens to them from the side: nobody sends a piece again that only
//! this program missed. The readers wait for ever for such a piece. So the pieces are put in order here first: copies are
//! dropped, a message with a missing piece is left out as a whole, and the rest is numbered anew without a hole.
//! Only the copies in this program are changed, never what the game gets.

use std::{
    collections::{BTreeMap, HashMap},
    time::{Duration, Instant},
};

/// Conversation (4), token (4), kind, pieces still to come, window (2), time (4), number (4), everything before this number was received (4), length (4).
const HEAD: usize = 28;
const PUSH: u8 = 81;
/// Once the other side says it has a piece, it only can come late from Windows, not from the network.
const LATE: Duration = Duration::from_secs(3);
/// Without that word it may still be sent again.
const LOST: Duration = Duration::from_secs(20);
/// Several parts of Windows show the same packet, one right after the other.
const COPY: Duration = Duration::from_secs(1);
/// Pieces in one rebuilt packet. Each is about 1200 bytes, and a packet holds 65535.
const TOGETHER: usize = 40;

struct Piece {
    left: u8,
    bytes: Vec<u8>,
}

#[derive(Default)]
struct Stream {
    next: u32,
    held: BTreeMap<u32, Piece>,
    /// Pieces of the message that isn't complete yet.
    open: Vec<Piece>,
    /// After a hole, until the next message begins.
    skipping: bool,
    /// The number the next piece gets.
    out: u32,
    /// Everything before this number was received, says the other side.
    had: u32,
    hole_since: Option<Instant>,
    /// The game said hello since, so this conversation may begin again.
    may_restart: bool,
}

/// What happened so far, to say what went wrong instead of guessing.
#[derive(Default, Clone, Copy, PartialEq, Debug)]
pub struct Count {
    pub packets: u64,
    pub messages: u64,
    /// Places where at least one piece never came.
    pub holes: u64,
    pub biggest: usize,
}

#[derive(Default)]
pub struct Mender {
    /// Some games put a few more bytes behind the header of each piece.
    extra: usize,
    /// By conversation, and whether the server is the one talking.
    streams: HashMap<(u32, bool), Stream>,
    hello: Option<Instant>,
    /// A conversation that began again, until its first packet goes out.
    again: Option<u32>,
    pub count: Count,
}

/// A packet as a reader wants it, and whether a new conversation starts with it.
#[derive(Debug, PartialEq)]
pub struct Whole {
    pub packet: Vec<u8>,
    pub fresh: bool,
}

fn u16_at(b: &[u8], i: usize) -> Option<u16> { Some(u16::from_be_bytes(b.get(i..i + 2)?.try_into().ok()?)) }
fn u32_at(b: &[u8], i: usize) -> Option<u32> { Some(u32::from_le_bytes(b.get(i..i + 4)?.try_into().ok()?)) }

/// The two ports and what is inside, from a packet that starts with its Ethernet header. A packet that was cut off gives what is left of it.
pub fn udp(packet: &[u8]) -> Option<(u16, u16, &[u8])> {
    let (mut kind, mut at) = (u16_at(packet, 12)?, 14);
    while matches!(kind, 0x8100 | 0x88a8) {
        (kind, at) = (u16_at(packet, at + 2)?, at + 4);
    }
    // Some connections to the internet wrap every packet once more.
    if kind == 0x8864 {
        (kind, at) = (if u16_at(packet, at + 6)? == 0x0057 { 0x86dd } else { 0x0800 }, at + 8);
    }
    let ip = packet.get(at..)?;
    let at = match kind {
        0x0800 if *ip.get(9)? == 17 && u16_at(ip, 6)? & 0x1fff == 0 => usize::from(ip[0] & 15) * 4,
        0x86dd if *ip.get(6)? == 17 => 40,
        _ => return None,
    };
    let (from, to, long) = (u16_at(ip, at)?, u16_at(ip, at + 2)?, usize::from(u16_at(ip, at + 4)?));
    let inside = ip.get(at + 8..)?;
    // Short packets are filled up with zeros. Glued ones don't always say their real length.
    let real = long.checked_sub(8).filter(|n| inside.len() > *n && inside.len() - n < 32).unwrap_or(inside.len());
    Some((from, to, &inside[..real]))
}

/// The same the other way round, as the simplest packet there is.
fn wrap(from: u16, to: u16, inside: &[u8]) -> Vec<u8> {
    let long = |n: usize| (n as u16).to_be_bytes();
    let mut p = vec![0; 12];
    p.extend([8, 0, 0x45, 0]);
    p.extend(long(inside.len() + 28));
    p.extend([0, 0, 0, 0, 64, 17, 0, 0, 10, 0, 0, 1, 10, 0, 0, 2]);
    p.extend(from.to_be_bytes());
    p.extend(to.to_be_bytes());
    p.extend(long(inside.len() + 8));
    p.extend([0, 0]);
    p.extend(inside);
    p
}

/// Which conversation a packet made here belongs to.
pub fn talk_of(packet: &[u8]) -> Option<u32> {
    let (_, _, inside) = udp(packet)?;
    if inside.len() < HEAD { None } else { u32_at(inside, 0) }
}

impl Mender {
    pub fn new(extra: usize) -> Self {
        Self { extra, ..Self::default() }
    }

    pub fn mend(&mut self, ports: &[u16], packet: &[u8], now: Instant) -> Vec<Whole> {
        let Some((from, to, mut inside)) = udp(packet) else { return vec![] };
        let server = ports.contains(&from);
        if !server && !ports.contains(&to) { return vec![] }
        self.count.packets += 1;
        self.count.biggest = self.count.biggest.max(packet.len());
        if inside.len() <= 20 {
            // Hello and goodbye, which have no number.
            if inside.get(..4) == Some(&[0, 0, 0, 0xff]) && self.hello.is_none_or(|t| now - t > COPY) {
                self.hello = Some(now);
                self.streams.values_mut().for_each(|s| s.may_restart = true);
            }
            return vec![Whole { packet: wrap(from, to, inside), fresh: false }];
        }
        let mut done = vec![];
        let mut talks = vec![];
        while inside.len() >= HEAD {
            let (Some(talk), Some(number), Some(had), Some(long)) = (u32_at(inside, 0), u32_at(inside, 16), u32_at(inside, 20), u32_at(inside, 24)) else { break };
            let end = HEAD + self.extra + long as usize;
            // The rest was cut off.
            if inside.len() < end { break }
            let (piece, rest) = inside.split_at(end);
            inside = rest;
            if !talks.contains(&talk) { talks.push(talk); }
            if self.streams.len() > 16 && !self.streams.contains_key(&(talk, server)) { self.streams.clear(); }
            let other = self.streams.entry((talk, !server)).or_default();
            other.had = other.had.max(had);
            if piece[8] != PUSH { continue }
            if number == 0 && self.streams.get(&(talk, server)).is_some_and(|s| s.may_restart && s.next > 0) {
                self.streams.remove(&(talk, server));
                self.streams.remove(&(talk, !server));
                self.again = Some(talk);
            }
            let s = self.streams.entry((talk, server)).or_default();
            // Without its beginning nothing of a conversation can be read, and there would be no end to waiting for it.
            if number >= s.next && number - s.next < 4096 && s.held.len() < 4096 {
                s.held.entry(number).or_insert_with(|| Piece { left: piece[9], bytes: piece.to_vec() });
            }
        }
        for talk in talks {
            for side in [server, !server] {
                let Some(s) = self.streams.get_mut(&(talk, side)) else { continue };
                let (messages, holes) = s.take(now);
                self.count.holes += holes;
                self.count.messages += messages.len() as u64;
                let (from, to) = if side == server { (from, to) } else { (to, from) };
                for m in messages {
                    for part in m.chunks(TOGETHER) {
                        let all: Vec<u8> = part.iter().flat_map(|p| {
                            let mut b = p.bytes.clone();
                            b[16..20].copy_from_slice(&s.out.to_le_bytes());
                            s.out += 1;
                            b
                        }).collect();
                        done.push(Whole { packet: wrap(from, to, &all), fresh: self.again.take_if(|t| *t == talk).is_some() });
                    }
                }
            }
        }
        done
    }
}

impl Stream {
    /// Every message that is complete by now, and how many holes were given up on.
    fn take(&mut self, now: Instant) -> (Vec<Vec<Piece>>, u64) {
        let (mut done, mut holes) = (vec![], 0);
        loop {
            while let Some(p) = self.held.remove(&self.next) {
                self.next += 1;
                self.hole_since = None;
                let last = p.left == 0;
                if self.skipping {
                    // Whether this is the end of the broken message or a whole short one can't be told apart, so it goes with it.
                    self.skipping = !last;
                    continue;
                }
                self.open.push(p);
                if last { done.push(std::mem::take(&mut self.open)); }
            }
            let Some((&first, _)) = self.held.first_key_value() else { break };
            let since = *self.hole_since.get_or_insert(now);
            // The login is in the first pieces. Without them there is no use in going on.
            if self.next == 0 || now - since < if self.had >= first { LATE } else { LOST } { break }
            holes += 1;
            self.next = first;
            self.open.clear();
            self.skipping = true;
        }
        (done, holes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PORT: u16 = 22101;

    fn piece(number: u32, left: u8, had: u32, text: &[u8]) -> Vec<u8> {
        let mut b = [7u32.to_le_bytes(), 9u32.to_le_bytes()].concat();
        b.extend([PUSH, left, 0, 1, 0, 0, 0, 0]);
        for n in [number, had, text.len() as u32] { b.extend(n.to_le_bytes()); }
        b.extend([0xee; 4]);
        b.extend(text);
        b
    }
    fn down(inside: &[u8]) -> Vec<u8> { wrap(PORT, 5000, inside) }
    fn up(inside: &[u8]) -> Vec<u8> { wrap(5000, PORT, inside) }

    /// The numbers and texts a reader would see.
    fn seen(all: &[Whole]) -> Vec<(u32, String)> {
        all.iter().flat_map(|w| {
            let mut inside = udp(&w.packet).unwrap().2;
            let mut out = vec![];
            while inside.len() >= 32 {
                let end = 32 + u32_at(inside, 24).unwrap() as usize;
                out.push((u32_at(inside, 16).unwrap(), String::from_utf8(inside[32..end].to_vec()).unwrap()));
                inside = &inside[end..];
            }
            out
        }).collect()
    }
    fn says(list: &[(u32, &str)]) -> Vec<(u32, String)> { list.iter().map(|(n, t)| (*n, t.to_string())).collect() }

    #[test]
    fn puts_pieces_in_order_and_drops_copies() {
        let (mut m, t) = (Mender::new(4), Instant::now());
        let (a, b, c) = (down(&piece(0, 0, 0, b"one")), down(&piece(1, 1, 0, b"tw")), down(&piece(2, 0, 0, b"o")));
        assert_eq!(seen(&m.mend(&[PORT], &a, t)), says(&[(0, "one")]));
        assert!(m.mend(&[PORT], &a, t).is_empty());
        assert!(m.mend(&[PORT], &c, t).is_empty());
        assert_eq!(seen(&m.mend(&[PORT], &b, t)), says(&[(1, "tw"), (2, "o")]));
        assert_eq!((m.count.holes, m.count.messages), (0, 2));
    }

    #[test]
    fn reads_what_windows_glued_together_and_what_was_cut_off() {
        let (mut m, t) = (Mender::new(4), Instant::now());
        let glued: Vec<u8> = (0..50).flat_map(|n| piece(n, 0, 0, &[b'x'; 1200])).collect();
        assert_eq!(m.mend(&[PORT], &down(&glued), t).len(), 50);
        let mut cut = down(&[piece(50, 0, 0, b"yes"), piece(51, 0, 0, b"no")].concat());
        cut.pop();
        assert_eq!(seen(&m.mend(&[PORT], &cut, t)), says(&[(50, "yes")]));
        assert_eq!(seen(&m.mend(&[PORT], &down(&piece(51, 0, 0, b"no")), t)), says(&[(51, "no")]));
    }

    #[test]
    fn leaves_out_a_message_with_a_hole_and_goes_on() {
        let (mut m, t) = (Mender::new(4), Instant::now());
        let s = Duration::from_secs;
        m.mend(&[PORT], &down(&piece(0, 0, 0, b"login")), t);
        // Number 1 to 3 is one message, and 2 never comes.
        m.mend(&[PORT], &down(&[piece(1, 2, 0, b"a"), piece(3, 0, 0, b"c"), piece(4, 0, 0, b"after")].concat()), t);
        // The game says it has everything before 5, so nobody will send it again.
        assert!(m.mend(&[PORT], &up(&piece(0, 0, 5, b"thanks")), t + s(1)).iter().all(|w| seen(std::slice::from_ref(w)) == says(&[(0, "thanks")])));
        let got = m.mend(&[PORT], &down(&piece(5, 0, 0, b"more")), t + s(4));
        assert_eq!(seen(&got), says(&[(1, "after"), (2, "more")]));
        assert_eq!(m.count.holes, 1);
        // Too late now.
        assert!(m.mend(&[PORT], &down(&piece(2, 1, 0, b"b")), t + s(5)).is_empty());
    }

    #[test]
    fn waits_longer_while_the_piece_may_still_be_sent_again() {
        let (mut m, t) = (Mender::new(4), Instant::now());
        let s = Duration::from_secs;
        m.mend(&[PORT], &down(&piece(0, 0, 0, b"login")), t);
        m.mend(&[PORT], &down(&piece(2, 0, 0, b"c")), t);
        assert!(m.mend(&[PORT], &down(&piece(3, 0, 0, b"d")), t + s(10)).is_empty());
        assert_eq!(seen(&m.mend(&[PORT], &down(&piece(1, 0, 0, b"b")), t + s(11))), says(&[(1, "b"), (2, "c"), (3, "d")]));
    }

    #[test]
    fn never_starts_in_the_middle() {
        let (mut m, t) = (Mender::new(4), Instant::now());
        for n in 100..200 {
            assert!(m.mend(&[PORT], &down(&piece(n, 0, 200, b"x")), t + Duration::from_secs(n.into())).is_empty());
        }
    }

    #[test]
    fn starts_again_when_the_game_does() {
        let (mut m, t) = (Mender::new(4), Instant::now());
        let hello = up(&[&[0, 0, 0, 0xff][..], &[0; 16]].concat());
        let s = Duration::from_secs;
        let first = down(&piece(0, 0, 0, b"login"));
        assert_eq!(m.mend(&[PORT], &hello, t).len(), 1);
        assert_eq!(m.mend(&[PORT], &first, t).len(), 1);
        // Copies of both, as Windows shows them.
        m.mend(&[PORT], &hello, t);
        assert!(m.mend(&[PORT], &first, t).is_empty());
        m.mend(&[PORT], &hello, t + s(60));
        let again = m.mend(&[PORT], &first, t + s(61));
        assert_eq!((seen(&again), again[0].fresh), (says(&[(0, "login")]), true));
    }

    #[test]
    fn looks_inside_the_wrappings() {
        let plain = down(b"0123456789012345678901234567890");
        let wrapped = |kind: &[u8]| [&plain[..12], kind, &plain[14..]].concat();
        for p in [plain.clone(), wrapped(&[0x81, 0, 0, 5, 8, 0]), wrapped(&[0x88, 0x64, 0x11, 0, 0, 1, 0, 9, 0, 0x21]), [&plain[..], &[0; 6]].concat()] {
            assert_eq!(udp(&p), Some((PORT, 5000, &b"0123456789012345678901234567890"[..])));
        }
        assert_eq!(udp(&[0; 60]), None);
    }
}
