//! Reads a message whose layout nobody wrote down: it is a list of numbered fields, each a number or a run of bytes.
//! The numbers of the fields change with every version of a game, but what stands in them doesn't.

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Val<'a> {
    Num(u64),
    /// A text, a message inside the message, or a list of numbers.
    Run(&'a [u8]),
    /// A number with digits behind the point.
    Real(f32),
    /// Eight bytes that are no whole number. Nothing here needs them.
    Other,
}

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Message<'a>(pub Vec<(u32, Val<'a>)>);

impl<'a> Message<'a> {
    /// Nothing if a single byte doesn't fit.
    pub fn read(mut b: &'a [u8]) -> Option<Self> {
        let mut out = vec![];
        while !b.is_empty() { out.push(one(&mut b)?); }
        Some(Self(out))
    }
    /// As far as it can be read. Some messages have a signature behind them.
    pub fn beginning(mut b: &'a [u8]) -> Self {
        Self(std::iter::from_fn(|| one(&mut b)).collect())
    }
    pub fn num(&self, field: u32) -> u64 {
        self.0.iter().find_map(|(f, v)| match v { Val::Num(n) if *f == field => Some(*n), _ => None }).unwrap_or_default()
    }
    pub fn run(&self, field: u32) -> Option<&'a [u8]> {
        self.0.iter().find_map(|(f, v)| match v { Val::Run(b) if *f == field => Some(*b), _ => None })
    }
    pub fn nums(&self) -> impl Iterator<Item = u64> + '_ {
        self.0.iter().filter_map(|(_, v)| match v { Val::Num(n) => Some(*n), _ => None })
    }
    pub fn runs(&self) -> impl Iterator<Item = (u32, &'a [u8])> + '_ {
        self.0.iter().filter_map(|(f, v)| match v { Val::Run(b) => Some((*f, *b)), _ => None })
    }
    pub fn reals(&self) -> impl Iterator<Item = f32> + '_ {
        self.0.iter().filter_map(|(_, v)| match v { Val::Real(n) => Some(*n), _ => None })
    }
    /// The fields that hold runs of bytes, each with all it holds, in order.
    pub fn lists(&self) -> Vec<(u32, Vec<&'a [u8]>)> {
        let mut out: Vec<(u32, Vec<&[u8]>)> = vec![];
        for (f, b) in self.runs() {
            match out.iter_mut().find(|(x, _)| *x == f) {
                Some((_, all)) => all.push(b),
                None => out.push((f, vec![b])),
            }
        }
        out
    }
}

fn one<'a>(b: &mut &'a [u8]) -> Option<(u32, Val<'a>)> {
    let tag = number(b)?;
    let field = u32::try_from(tag >> 3).ok().filter(|f| *f > 0)?;
    Some((field, match tag & 7 {
        0 => Val::Num(number(b)?),
        1 => { take(b, 8)?; Val::Other }
        2 => { let n = number(b)?; Val::Run(take(b, n)?) }
        5 => Val::Real(f32::from_le_bytes(take(b, 4)?.try_into().ok()?)),
        _ => return None,
    }))
}

fn take<'a>(b: &mut &'a [u8], n: u64) -> Option<&'a [u8]> {
    let (a, rest) = b.split_at_checked(usize::try_from(n).ok()?)?;
    *b = rest;
    Some(a)
}

fn number(b: &mut &[u8]) -> Option<u64> {
    let mut v = 0u64;
    for shift in (0..64).step_by(7) {
        let (first, rest) = b.split_first()?;
        *b = rest;
        v |= u64::from(first & 0x7f) << shift;
        if first & 0x80 == 0 {
            return Some(v);
        }
    }
    None
}

/// A run that is a list of numbers.
pub fn numbers(mut b: &[u8]) -> Option<Vec<u64>> {
    let mut out = vec![];
    while !b.is_empty() { out.push(number(&mut b)?); }
    Some(out)
}

/// For writing test messages.
pub mod write {
    fn number(mut v: u64, out: &mut Vec<u8>) {
        while v >= 0x80 {
            out.push(v as u8 | 0x80);
            v >>= 7;
        }
        out.push(v as u8);
    }
    pub fn num(field: u32, v: u64) -> Vec<u8> {
        let mut out = vec![];
        number(u64::from(field) << 3, &mut out);
        number(v, &mut out);
        out
    }
    pub fn run(field: u32, b: impl AsRef<[u8]>) -> Vec<u8> {
        let (mut out, b) = (vec![], b.as_ref());
        number(u64::from(field) << 3 | 2, &mut out);
        number(b.len() as u64, &mut out);
        out.extend(b);
        out
    }
}

#[cfg(test)]
mod tests {
    use super::{write::*, *};

    #[test]
    fn reads_what_was_written() {
        let b = [num(3, 300), run(7, "hi"), run(7, num(1, 5))].concat();
        let m = Message::read(&b).unwrap();
        assert_eq!((m.num(3), m.num(4), m.run(7)), (300, 0, Some(&b"hi"[..])));
        assert_eq!(m.lists()[0].1.len(), 2);
        assert!(Message::read(&b[..b.len() - 1]).is_none());
        assert!(Message::read(&[0xff; 12]).is_none());
        assert!(Message::read(&[0x0a, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x01]).is_none());
    }
}
