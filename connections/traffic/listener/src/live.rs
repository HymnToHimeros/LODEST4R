//! What happens while somebody plays. The game gives its messages and their fields new numbers with every version,
//! and nobody writes them down in time. So these are known by what stands in them, and anything that isn't
//! clearly the right thing is left alone: a wish needs a price, a banner and prizes that all exist.
//! The shapes come from message definitions that fans have published.

use lodest4r_ear::wire::{Message, Val};
use serde::Serialize;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Wish {
    /// In milliseconds.
    pub at: u64,
    /// The game's own number for the kind of banner, or 0 if it couldn't be told.
    pub banner: u64,
    /// In the order they came out: the name, and the stars, or 0 if nobody knows.
    pub got: Vec<(String, u32)>,
}

const INTERTWINED: u64 = 223;
const ACQUAINT: u64 = 224;
const STANDARD: u64 = 200;
const BANNERS: [u64; 6] = [100, STANDARD, 301, 302, 400, 500];

/// Whose account it is, from the server's answer to signing in. That answer carries a secret of 256 bytes written as text, and
/// one number as long as a UID. Its field was 9 in versions 7.2 and 7.3, which decides if there is more than one.
/// The outer nothing means that this isn't the answer, the inner one that it doesn't say.
/// The way to know it follows Teyvat.me Capture (MIT, Copyright (c) 2026 tawan475) and the notes of GGScanner.
pub fn signed_in(body: &[u8]) -> Option<Option<u64>> {
    let m = Message::beginning(body);
    let secret = |b: &[u8]| b.len() == 344 && b.ends_with(b"==") && b[..342].iter().all(|c| c.is_ascii_alphanumeric() || b"+/".contains(c));
    m.runs().find(|(_, b)| secret(b))?;
    let long = |n: &u64| (100_000_000..=u64::from(u32::MAX)).contains(n);
    let mut all: Vec<u64> = m.nums().filter(long).collect();
    all.sort_unstable();
    all.dedup();
    Some(match all[..] { [uid] => Some(uid), _ => Some(m.num(9)).filter(long) })
}

/// Whether a number is one of those the game gives to what a wish can bring: a character's card or a weapon.
/// Characters up to number 99 have the cards 1002 to 1099, all later ones 4100 and up. The 1100s are constellations.
fn may_be_prize(id: u64) -> bool { matches!(id, 1002..1100 | 4100..5000 | 11_000..16_000) }

/// Starglitter and stardust. Only wishes bring them, so they show one even if its price can't be found.
pub const DUST: [u64; 2] = [221, 222];

/// The answer to a wish holds what it cost, on which kind of banner, and one entry for each prize.
/// If it is clearly one, but brought something nobody here knows, it gives back how many prizes it had.
pub fn wish(m: &Message, now: u64, prize: impl Fn(u32) -> Option<(String, u32)>) -> Option<Result<Wish, usize>> {
    let inside = |b: &[u8]| Message::read(b).map(|x| x.nums().collect::<Vec<_>>()).unwrap_or_default();
    let fate = |n: &u64| [INTERTWINED, ACQUAINT].contains(n);
    let paid = m.nums().find(fate).or_else(|| m.runs().flat_map(|(_, b)| inside(b)).find(fate));
    // Beside the prize stand its constellation and the starglitter or stardust, which are no prizes.
    let one = |b: &[u8]| -> Option<Option<(String, u32)>> {
        let entry = Message::read(b)?;
        let all: Vec<Vec<u64>> = entry.runs().map(|(_, x)| inside(x)).collect();
        if paid.is_none() && !all.iter().flatten().any(|n| DUST.contains(n)) { return None }
        let mut ids: Vec<u64> = all.iter().filter_map(|x| x.iter().copied().find(|n| may_be_prize(*n))).collect();
        ids.sort_unstable();
        ids.dedup();
        match ids[..] { [id] => Some(prize(u32::try_from(id).ok()?)), _ => None }
    };
    let all = m.lists().into_iter().filter(|(_, l)| [1, 10].contains(&l.len())).find_map(|(_, l)| l.into_iter().map(one).collect::<Option<Vec<_>>>())?;
    let count = all.len();
    let Some(got) = all.into_iter().collect::<Option<Vec<_>>>() else { return Some(Err(count)) };
    // How often somebody wished today stands there too, and can look like a banner. Only this one takes the other kind of fate.
    let mut kinds: Vec<u64> = m.nums().filter(|n| BANNERS.contains(n) && (*n > STANDARD) == (paid != Some(ACQUAINT))).collect();
    kinds.sort_unstable();
    kinds.dedup();
    let banner = match kinds[..] {
        [one] => one,
        _ if paid == Some(ACQUAINT) => STANDARD,
        _ => 0,
    };
    Some(Ok(Wish { at: now, banner, got }))
}

/// Whether something in a message could belong to a wish, though it wasn't recognised as one: the price in fates, or ten things that can be prizes.
pub fn like_a_wish(m: &Message, deep: u32) -> bool {
    fn prize_in(b: &[u8], deep: u32) -> bool {
        Message::read(b).is_some_and(|m| m.nums().any(may_be_prize) || (deep > 0 && m.runs().any(|(_, x)| prize_in(x, deep - 1))))
    }
    m.nums().any(|n| [INTERTWINED, ACQUAINT].contains(&n))
        || m.lists().iter().any(|(_, l)| l.len() == 10 && l.iter().all(|b| prize_in(b, 2)))
        || (deep > 0 && m.runs().any(|(_, b)| Message::read(b).is_some_and(|x| like_a_wish(&x, deep - 1))))
}

/// How a message is built, for a report: which fields it has and what kind of thing stands in them. Of numbers only small ones
/// are written out, such as those of items, so it says neither who is playing nor when.
pub fn shape(m: &Message, deep: u32) -> String {
    let mut parts: Vec<String> = m.0.iter().filter_map(|(f, v)| match v {
        Val::Num(n) if *n < 20_000 => Some(format!("{f}={n}")),
        Val::Num(_) => Some(format!("{f}=big")),
        Val::Real(_) | Val::Other => Some(format!("{f}=real")),
        Val::Run(_) => None,
    }).collect();
    for (f, l) in m.lists() {
        let text = |b: &[u8]| b.len() > 3 && std::str::from_utf8(b).is_ok_and(|t| !t.chars().any(char::is_control));
        let of = l.iter().take(10).map(|b| match Message::read(b) {
            _ if text(b) => "text".into(),
            Some(x) if deep > 0 => shape(&x, deep - 1),
            _ => format!("{} bytes", b.len()),
        }).collect::<Vec<_>>().join(" | ");
        parts.push(format!("{f}={}x({of})", l.len()));
    }
    parts.join(" ")
}

/// The player's own numbers stand in a list where every entry says twice which number it is. Gives back the list's field too.
pub fn numbers(m: &Message) -> Option<(u32, Vec<(u64, u64)>)> {
    m.lists().into_iter().find_map(|(field, list)| {
        let all = list.into_iter().map(|b| {
            let e = Message::read(b)?;
            let (kind, v) = (e.num(1), Message::read(e.run(2)?)?);
            ((10_000..10_100).contains(&kind) && v.num(1) == kind && v.reals().next().is_none()).then(|| (kind, v.num(4).max(v.num(2))))
        }).collect::<Option<Vec<_>>>()?;
        Some((field, all))
    })
}

/// The name stands beside the big list of numbers, and is the only text there.
pub fn name(m: &Message, list: u32) -> Option<String> {
    if m.runs().filter(|(f, _)| *f == list).count() < 10 { return None }
    let mut texts = m.runs().filter(|(f, _)| *f != list).filter_map(|(_, b)| std::str::from_utf8(b).ok()).filter(|t| (1..=40).contains(&t.chars().count()) && !t.chars().any(char::is_control));
    let first = texts.next()?;
    texts.next().is_none().then(|| first.to_string())
}

/// Each expedition names the character, when it began, and how many hours it takes. Gives back when each is over, in seconds.
pub fn trips(m: &Message, now: u64, mine: impl Fn(u64) -> bool) -> Option<Vec<u64>> {
    m.lists().into_iter().find_map(|(_, list)| {
        let mut all = list.into_iter().map(|b| {
            let e = Message::read(b)?;
            let v = Message::read(e.run(2)?).filter(|_| mine(e.num(1)))?;
            let began = v.nums().find(|n| (now.saturating_sub(60 * 86_400)..=now + 300).contains(n))?;
            let hours = v.nums().find(|n| [4, 8, 12, 15, 20].contains(n))?;
            // Some characters are faster. The number says either how much is left or how much is saved, and none saves half.
            let share = v.0.iter().find_map(|(_, x)| match x { Val::Real(r) if *r > 0.0 && *r < 1.0 => Some(if *r < 0.5 { 1.0 - r } else { *r }), _ => None }).unwrap_or(1.0);
            Some(began + (hours as f64 * 3600.0 * f64::from(share)) as u64)
        }).collect::<Option<Vec<_>>>()?;
        all.sort_unstable();
        Some(all)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use lodest4r_ear::wire::write::{num, run};

    const NOW: u64 = 1_798_000_000;
    fn prize(id: u32) -> Option<(String, u32)> {
        match id { 11301 => Some(("Cool Steel".into(), 3)), 1046 => Some(("Hu Tao".into(), 5)), 1023 => Some(("Xiangling".into(), 4)), 4121 => Some(("Aino".into(), 4)), _ => None }
    }
    /// A prize as the game sends it: the thing itself, and the starglitter or stardust that comes with it.
    fn entry(id: u64) -> Vec<u8> {
        run(15, [run(9, [num(1, id), num(7, 1)].concat()), run(4, [num(1, 222), num(7, 15)].concat())].concat())
    }

    #[test]
    fn the_answer_to_signing_in_says_whose_account_it_is() {
        let secret = |f| run(f, format!("{}==", "aB3/+x".repeat(57)));
        // The account number of the website stands there as text and isn't the UID.
        let more = [num(2, 1), run(6, "300000003"), num(11, 0), num(14, 1 << 40), secret(253), num(551, 5)].concat();
        assert_eq!(signed_in(&[num(9, 700_000_001), more.clone()].concat()), Some(Some(700_000_001)));
        // In another field, as after an update of the game, and with a signature behind it that is no message.
        assert_eq!(signed_in(&[num(4, 700_000_001), more.clone(), vec![0xff; 40]].concat()), Some(Some(700_000_001)));
        // A date is as long as a UID.
        assert_eq!(signed_in(&[num(1, 1_798_000_000), num(9, 700_000_001), more.clone()].concat()), Some(Some(700_000_001)));
        assert_eq!(signed_in(&[num(1, 1_798_000_000), num(4, 700_000_001), more.clone()].concat()), Some(None));
        assert_eq!(signed_in(&more), Some(None));
        assert_eq!(signed_in(&[num(9, 700_000_001), run(6, "300000003")].concat()), None);
    }

    #[test]
    fn a_wish_is_known_by_what_is_in_it() {
        let ten = [vec![num(3, 10), num(8, 223), num(12, 301), num(6, 2147483647)], vec![entry(11301); 9], vec![entry(1046)]].concat().concat();
        let w = wish(&Message::read(&ten).unwrap(), 5, prize).unwrap().unwrap();
        assert_eq!((w.banner, w.got.len(), w.got[9].0.as_str(), w.got[9].1), (301, 10, "Hu Tao", 5));
        // Paid with the other kind, only one banner is possible.
        let one = [num(3, 1), num(8, 224), entry(11301)].concat();
        assert_eq!(wish(&Message::read(&one).unwrap(), 5, prize).unwrap().unwrap().banner, 200);
        // It isn't said which banner: that is no reason to guess.
        let odd = [num(8, 223), entry(11301)].concat();
        assert_eq!(wish(&Message::read(&odd).unwrap(), 5, prize).unwrap().unwrap().banner, 0);
    }

    #[test]
    fn what_only_looks_like_a_wish_is_left_alone() {
        for b in [[num(3, 1), run(15, run(9, num(1, 11301)))].concat(), [num(8, 223), entry(99)].concat(), [num(8, 223), entry(11301), entry(11301)].concat(), [num(8, 223), entry(1121)].concat(), [num(8, 223), num(1, 11301)].concat()] {
            assert_eq!(wish(&Message::read(&b).unwrap(), 5, prize), None);
        }
    }

    /// Laid out as fans wrote it down for version 7.3, with a character who was there already and one of the newer ones.
    #[test]
    fn a_wish_in_version_7_3() {
        let thing = |f, id, n| run(f, [num(1, id), num(2, n)].concat());
        let again = |card, constellation| run(13, [run(6, [thing(4, constellation, 1), num(5, 1)].concat()), run(6, thing(4, 221, 2)), thing(11, constellation, 1), thing(11, 221, 2), thing(15, card, 1)].concat());
        let sword = run(13, [thing(11, 222, 15), thing(15, 11301, 1)].concat());
        let end = [num(1, 2147483647), num(2, 2147483647), num(4, 223), num(5, 10), num(6, 223), num(8, 10), num(9, 1_234_567), num(10, 12_345), num(12, 1), num(15, 301), num(1648, 200), num(1753, 20)].concat();
        let ten = [vec![again(1023, 1123), again(4121, 5121)], vec![sword; 8], vec![end]].concat().concat();
        let w = wish(&Message::read(&ten).unwrap(), 5, prize).unwrap().unwrap();
        assert_eq!((w.banner, w.got.len(), w.got[0].0.as_str(), w.got[1].0.as_str()), (301, 10, "Xiangling", "Aino"));
        // Somebody so new that no list has them yet: it is still known that there was a wish.
        let one = [again(4999, 5999), num(4, 223), num(15, 301)].concat();
        assert_eq!(wish(&Message::read(&one).unwrap(), 5, prize), Some(Err(1)));
    }

    #[test]
    fn a_wish_is_known_even_if_its_price_stands_elsewhere() {
        let deeper = [run(3, num(1, 223)), num(12, 302), entry(11301)].concat();
        assert_eq!(wish(&Message::read(&deeper).unwrap(), 5, prize).unwrap().unwrap().banner, 302);
        let nowhere = [num(12, 301), entry(11301)].concat();
        assert_eq!(wish(&Message::read(&nowhere).unwrap(), 5, prize).unwrap().unwrap().got[0].0, "Cool Steel");
    }

    #[test]
    fn something_like_a_wish_is_noticed_even_if_it_is_built_differently() {
        let deeper = |id| run(3, run(2, run(7, num(1, id))));
        let ten = (0..10).flat_map(|_| deeper(11301)).collect::<Vec<u8>>();
        for b in [[num(8, 223), num(1, 7)].concat(), ten.clone(), run(5, ten)] { assert!(like_a_wish(&Message::read(&b).unwrap(), 1)); }
        for b in [num(8, 222), deeper(11301), (0..10).flat_map(|_| deeper(100)).collect()] { assert!(!like_a_wish(&Message::read(&b).unwrap(), 1)); }
    }

    #[test]
    fn a_report_tells_the_shape_and_nobody() {
        let b = [num(4, 223), num(9, 700_000_001), run(2, "Aether"), entry(4121)].concat();
        let said = shape(&Message::read(&b).unwrap(), 2);
        assert!(said.contains("4=223") && said.contains("1=4121") && said.contains("9=big"), "{said}");
        assert!(!said.contains("700000001") && !said.contains("Aether"), "{said}");
    }

    fn number(k: u64, v: u64) -> Vec<u8> {
        run(6, [num(1, k), run(2, [num(1, k), num(2, v), num(4, v)].concat())].concat())
    }
    #[test]
    fn the_players_numbers_and_name() {
        let b = [vec![run(9, "Aether"), num(3, 77)], (10_010..10_022).map(|k| number(k, k - 10_000)).collect()].concat().concat();
        let m = Message::read(&b).unwrap();
        let (field, all) = numbers(&m).unwrap();
        assert_eq!((all.len(), all[5]), (12, (10_015, 15)));
        assert_eq!(name(&m, field).as_deref(), Some("Aether"));
        // A single change says no name, and one that contradicts itself says nothing.
        let one = number(10_015, 1600);
        assert_eq!(numbers(&Message::read(&one).unwrap()), Some((6, vec![(10_015, 1600)])));
        assert_eq!(name(&Message::read(&one).unwrap(), 6), None);
        let wrong = run(6, [num(1, 10_015), run(2, num(1, 10_016))].concat());
        assert_eq!(numbers(&Message::read(&wrong).unwrap()), None);
    }

    #[test]
    fn expeditions_say_when_they_are_back() {
        let trip = |guid: u64, more: Vec<u8>| run(2, [num(1, guid), run(2, [num(5, 1), num(3, NOW - 3600), num(8, 20), more].concat())].concat());
        let quick = [&[7u8 << 3 | 5][..], &0.75f32.to_le_bytes()].concat();
        let b = [trip(7, quick), trip(8, vec![])].concat();
        let m = Message::read(&b).unwrap();
        assert_eq!(trips(&m, NOW, |g| g < 9), Some(vec![NOW + 14 * 3600, NOW + 19 * 3600]));
        assert_eq!(trips(&m, NOW, |g| g == 7), None);
    }
}
