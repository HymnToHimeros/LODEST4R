//! Moves the pins with the mouse while the map is dragged. Comparing pictures always comes a moment late, so it only corrects.

use std::collections::VecDeque;

use super::find::Lay;

/// Milliseconds a game may take to show what the mouse did. Rule of thumb.
const LATEST: f32 = 400.0;
/// The overlay needs a moment too, so the pins may go ahead by this much. Rule of thumb.
const OURS: f32 = 20.0;
/// After this long without the button the map lies still.
const REST: f64 = 350.0;

type Far = (f32, f32);

#[derive(Default)]
pub struct Drag {
    /// Where the map was in the last picture, and how far the mouse had pulled for that.
    seen: Option<(Lay, Far)>,
    /// How far the mouse has pulled in all, counted only while its button is down on the game, and when.
    pulled: VecDeque<(f64, Far)>,
    mouse: Option<(i32, i32)>,
    let_go: f64,
    /// How many pictures in a row fit no pull at all.
    odd: u32,
    /// How long the game takes to show a pull.
    late: f32,
    /// How far the map goes for every dot the mouse goes, if that isn't the same.
    pace: Option<f32>,
    /// Where all of it last lay still.
    rest: Option<(Lay, Far)>,
}

/// The same place in the middle of the screen, at another size. A map begins far outside the screen,
/// so a size that is off by a thousandth would otherwise look like a long way.
fn sized(lay: Lay, s: f32, mid: Far) -> Lay {
    let k = s / lay.s;
    Lay { s, x: mid.0 - (mid.0 - lay.x) * k, y: mid.1 - (mid.1 - lay.y) * k }
}

/// Dragging never changes the size, but measuring it is never quite exact.
fn alike(a: Lay, b: Lay) -> bool {
    (a.s / b.s - 1.0).abs() < 0.01
}

impl Drag {
    /// `at` is a time in milliseconds.
    pub fn pull(&mut self, at: f64, mouse: (i32, i32), down: bool) {
        let (mut x, mut y) = self.pulled.back().map_or((0.0, 0.0), |p| p.1);
        if let (true, Some(was)) = (down, self.mouse) {
            x += (mouse.0 - was.0) as f32;
            y += (mouse.1 - was.1) as f32;
        }
        if down {
            self.let_go = at;
        }
        self.mouse = down.then_some(mouse);
        self.pulled.push_back((at, (x, y)));
        while self.pulled.len() > 2 && self.pulled[1].0 < at - 1500.0 {
            self.pulled.pop_front();
        }
    }

    /// How far the mouse had pulled at some moment.
    fn by(&self, at: f64) -> Far {
        self.pulled.iter().rev().find(|p| p.0 <= at).or(self.pulled.front()).map_or((0.0, 0.0), |p| p.1)
    }

    /// What a picture showed that was taken at `at`. `same` is when it shows nothing new. `mid` is the middle of the screen.
    pub fn saw(&mut self, at: f64, mut lay: Lay, same: bool, mid: Far) {
        let pace = self.pace.unwrap_or(1.0);
        let mut then = self.by(at - f64::from(self.late));
        if at - self.let_go > REST {
            self.odd = 0;
            then = self.by(at);
            if let Some((was, before)) = self.rest.filter(|r| alike(lay, r.0)) {
                let lay = sized(lay, was.s, mid);
                let (px, py) = (then.0 - before.0, then.1 - before.1);
                let far = px.hypot(py);
                let went = ((lay.x - was.x) * px + (lay.y - was.y) * py) / (far * far).max(1.0);
                // Much less than the mouse is the edge of the map, or a panel that was dragged.
                if far > 60.0 && (0.4..2.5).contains(&went) {
                    // A slower map looked like a late one until now.
                    if (went - pace).abs() > 0.05 {
                        self.late = 0.0;
                    }
                    self.pace = Some(went);
                }
            }
            self.rest = Some((lay, then));
        } else if let Some((was, before)) = self.seen.filter(|s| alike(lay, s.0)) {
            lay = sized(lay, was.s, mid);
            // The picture shows a pull from a moment ago. Which one tells how late the game is.
            let miss = |p: Far| (lay.x - was.x - (p.0 - before.0) * pace).hypot(lay.y - was.y - (p.1 - before.1) * pace);
            // The newest that fits counts. The mouse is read every few milliseconds, so also between two readings.
            let way = self.pulled.iter().zip(self.pulled.iter().skip(1)).rev().flat_map(|(a, b)| (1..=8).rev().map(move |k| {
                let k = k as f32 / 8.0;
                (a.0 + (b.0 - a.0) * f64::from(k), (a.1.0 + (b.1.0 - a.1.0) * k, a.1.1 + (b.1.1 - a.1.1) * k))
            }));
            let best = way.filter(|p| p.0 <= at && p.0 >= at - f64::from(LATEST)).min_by(|a, b| miss(a.1).total_cmp(&miss(b.1)));
            if let Some((when, p)) = best.filter(|p| miss(p.1) < 5.0) {
                self.odd = 0;
                then = p;
                // Before the map begins to move, nothing tells how late it is.
                if at <= self.let_go && self.rest.map(|(r, _)| sized(r, lay.s, mid)).is_some_and(|r| (lay.x - r.x).hypot(lay.y - r.y) > 8.0) {
                    self.late += ((at - when) as f32 - self.late) * 0.3;
                }
            } else {
                // One picture that fits nothing isn't worth a jump. Several are: the map stopped at its edge, or is moved by something else.
                self.odd += 1;
                if self.odd < 4 {
                    return;
                }
            }
        }
        if !same || self.seen.is_none() {
            self.seen = Some((lay, then));
        }
    }

    pub fn lost(&mut self) {
        self.seen = None;
        self.rest = None;
    }

    /// Where the game should show the map at `at`.
    pub fn now(&self, at: f64) -> Option<Lay> {
        let (lay, then) = self.seen?;
        let (pace, p) = (self.pace.unwrap_or(1.0), self.by(at - f64::from((self.late - OURS).max(0.0))));
        Some(Lay { x: lay.x + (p.0 - then.0) * pace, y: lay.y + (p.1 - then.1) * pace, ..lay })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Begins far outside the screen, like a real one.
    const S: Lay = Lay { s: 1.0, x: -9000.0, y: -9000.0 };
    const MID: Far = (960.0, 540.0);

    /// Drags there and back twice, for a game that shows it `late` ms late and moves its map `pace` times as far.
    /// A picture takes 70 ms to compare. Gives the largest jump and the furthest the pins were off, in the second round.
    fn drag(pace: f32, late: f64) -> (f32, f32) {
        let mut d = Drag::default();
        // Every other drag goes the same way back.
        let at = |t: f64| { let k = (t % 3000.0 / 1400.0).min(1.0); let k = if t % 6000.0 < 3000.0 { k } else { 1.0 - k }; ((900.0 * (k * 2.2).sin()) as i32, (400.0 * (k * 6.3).sin()) as i32) };
        let down = |t: f64| t % 3000.0 < 1500.0;
        let real = |t: f64| { let m = at((t - late).max(0.0)); Lay { x: S.x + m.0 as f32 * pace, y: S.y + m.1 as f32 * pace, ..S } };
        let mut taken = None;
        let (mut jump, mut far, mut last) = (0.0f32, 0.0f32, None::<Lay>);
        for i in 0..1500 {
            let t = f64::from(i) * 8.0;
            d.pull(t, at(t), down(t));
            match taken {
                Some(when) if t - when >= 70.0 => { let lay = sized(real(when), 1.0 + 0.002 * (t / 90.0).sin() as f32, MID); let same = d.now(when).is_some_and(|n| { let n = sized(n, lay.s, MID); (n.x - lay.x).hypot(n.y - lay.y) < 1.5 }); d.saw(when, lay, same, MID); taken = None; }
                None => taken = Some(t),
                _ => {}
            }
            let Some(now) = d.now(t).map(|n| sized(n, 1.0, MID)) else { continue };
            if t > 6000.0 {
                let real = real(t);
                far = far.max((now.x - real.x).hypot(now.y - real.y));
                if let Some(l) = last { jump = jump.max((now.x - l.x).hypot(now.y - l.y)); }
            }
            last = Some(now);
        }
        (jump, far)
    }

    #[test]
    fn goes_along_smoothly_however_late_everything_is() {
        // The mouse does up to 20 dots in one step here. The pins may be ahead by the moment the overlay needs itself.
        for (pace, late) in [(1.0, 0.0), (1.0, 33.0), (1.0, 100.0), (1.3, 0.0), (0.7, 0.0)] {
            let (jump, far) = drag(pace, late);
            assert!(jump < 45.0 && far < 75.0, "pace {pace}, {late} ms late: {jump}, {far}");
        }
    }

    #[test]
    fn moving_the_mouse_without_the_button_moves_nothing() {
        let mut d = Drag::default();
        d.saw(0.0, S, false, MID);
        d.pull(8.0, (0, 0), false);
        d.pull(16.0, (90, 40), false);
        d.pull(24.0, (90, 40), true);
        assert_eq!(d.now(24.0), Some(S));
        d.pull(32.0, (100, 45), true);
        assert_eq!(d.now(32.0), Some(Lay { x: S.x + 10.0, y: S.y + 5.0, ..S }));
        // The button goes up and the pins stay where they are.
        d.pull(40.0, (300, 300), false);
        assert_eq!(d.now(40.0), Some(Lay { x: S.x + 10.0, y: S.y + 5.0, ..S }));
    }
}
