//! Moves the pins with the mouse while the map is dragged. Comparing pictures always comes a moment late, so it only corrects.

use super::find::Lay;

#[derive(Default)]
pub struct Drag {
    /// Where the map was in the last picture, and how far the mouse had pulled by then.
    seen: Option<(Lay, (f32, f32))>,
    /// How far the mouse has pulled in all, counted only while its button is down on the game.
    pulled: (f32, f32),
    mouse: Option<(i32, i32)>,
    /// How far the map goes for every dot the mouse goes. Learned while dragging, because games may differ.
    pace: Option<f32>,
}

impl Drag {
    pub fn pull(&mut self, mouse: (i32, i32), down: bool) {
        if let (true, Some(was)) = (down, self.mouse) {
            self.pulled.0 += (mouse.0 - was.0) as f32;
            self.pulled.1 += (mouse.1 - was.1) as f32;
        }
        self.mouse = down.then_some(mouse);
    }

    /// To be asked just before a picture is taken.
    pub fn pulled(&self) -> (f32, f32) {
        self.pulled
    }

    /// What a picture showed, and how far the mouse had pulled when it was taken.
    pub fn saw(&mut self, lay: Lay, pulled: (f32, f32)) {
        if let Some((was, before)) = self.seen {
            let (px, py) = (pulled.0 - before.0, pulled.1 - before.1);
            let far = px.hypot(py);
            if far > 24.0 && (lay.s / was.s - 1.0).abs() < 0.004 {
                let pace = (((lay.x - was.x) * px + (lay.y - was.y) * py) / (far * far)).clamp(0.0, 2.0);
                self.pace = Some(self.pace.map_or(pace, |p| p + (pace - p) * 0.4));
            }
        }
        self.seen = Some((lay, pulled));
    }

    pub fn lost(&mut self) {
        self.seen = None;
    }

    /// Where the map should be right now.
    pub fn now(&self) -> Option<Lay> {
        let (lay, then) = self.seen?;
        let pace = self.pace.unwrap_or(1.0);
        Some(Lay { x: lay.x + (self.pulled.0 - then.0) * pace, y: lay.y + (self.pulled.1 - then.1) * pace, ..lay })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Drags in a circle while pictures come `late` steps after they were taken, and gives the worst distance after the start.
    fn worst(pace: f32, late: usize) -> f32 {
        let mut d = Drag::default();
        let at = |i: usize| ((700.0 + 300.0 * (i as f32 / 30.0).sin()) as i32, (500.0 + 200.0 * (i as f32 / 20.0).cos()) as i32);
        let real = |i: usize| Lay { s: 1.0, x: (at(i).0 - at(0).0) as f32 * pace, y: (at(i).1 - at(0).1) as f32 * pace };
        d.saw(real(0), (0.0, 0.0));
        let mut taken: Option<(usize, (f32, f32))> = None;
        let mut far = 0.0f32;
        for i in 0..400 {
            d.pull(at(i), true);
            match taken {
                Some((t, p)) if i - t >= late => { d.saw(real(t), p); taken = None; }
                None => taken = Some((i, d.pulled())),
                _ => {}
            }
            if i > 60 {
                let (now, real) = (d.now().unwrap(), real(i));
                far = far.max((now.x - real.x).hypot(now.y - real.y));
            }
        }
        far
    }

    #[test]
    fn stays_on_the_map_however_late_the_pictures_come() {
        assert!(worst(1.0, 6) < 0.5);
        // A map that moves faster or slower than the mouse is learned quickly.
        assert!(worst(1.3, 6) < 6.0, "{}", worst(1.3, 6));
        assert!(worst(0.7, 6) < 6.0, "{}", worst(0.7, 6));
    }

    #[test]
    fn moving_the_mouse_without_the_button_moves_nothing() {
        let mut d = Drag::default();
        let lay = Lay { s: 2.0, x: 5.0, y: 6.0 };
        d.saw(lay, d.pulled());
        d.pull((0, 0), false);
        d.pull((90, 40), false);
        d.pull((90, 40), true);
        assert_eq!(d.now(), Some(lay));
        d.pull((100, 45), true);
        assert_eq!(d.now(), Some(Lay { x: 15.0, y: 11.0, ..lay }));
        // The button goes up and the pins stay where they are.
        d.pull((300, 300), false);
        assert_eq!(d.now(), Some(Lay { x: 15.0, y: 11.0, ..lay }));
    }
}
