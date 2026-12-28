//! Finds a picture of a part of a map on the whole map. Plain sums: nothing here knows a screen or a game.
//! Both pictures lose their soft shading first, so a different tint or brightness doesn't matter.

use std::sync::Arc;

use rustfft::{num_complex::Complex32, Fft, FftPlanner};

#[derive(Clone)]
pub struct Gray {
    pub w: usize,
    pub h: usize,
    pub px: Vec<f32>,
}

/// A place on the map times `s`, moved by `x` and `y`, is a place in the picture.
#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Lay {
    pub s: f32,
    pub x: f32,
    pub y: f32,
}

/// `score` is how alike the two are, 0 to 1. `lead` is how much better this spot is than the next best one within reach.
#[derive(Clone, Copy, Debug)]
pub struct Found {
    pub lay: Lay,
    pub score: f32,
    pub lead: f32,
}

impl Found {
    pub fn sure(&self) -> bool {
        self.score > 0.3 && self.lead > 1.5
    }
}

impl Gray {
    pub fn new(w: usize, h: usize) -> Self {
        Gray { w, h, px: vec![0.0; w * h] }
    }

    /// Averages down (or stretches) to a new size.
    pub fn sized(&self, w: usize, h: usize) -> Gray {
        let across = weights(self.w, w);
        let down = weights(self.h, h);
        let mut mid = Gray::new(w, self.h);
        for y in 0..self.h {
            let row = &self.px[y * self.w..][..self.w];
            for (x, (from, ws)) in across.iter().enumerate() {
                mid.px[y * w + x] = ws.iter().zip(&row[*from..]).map(|(a, b)| a * b).sum();
            }
        }
        let mut out = Gray::new(w, h);
        for (y, (from, ws)) in down.iter().enumerate() {
            for (i, k) in ws.iter().enumerate() {
                let row = &mid.px[(from + i) * w..][..w];
                for (o, v) in out.px[y * w..][..w].iter_mut().zip(row) {
                    *o += k * v;
                }
            }
        }
        out
    }

    /// Keeps edges and small shapes, drops shading.
    pub fn crisp(&self) -> Gray {
        const R: usize = 6;
        let soft = self.blur(R);
        Gray { w: self.w, h: self.h, px: self.px.iter().zip(&soft).map(|(a, b)| (a - b).clamp(-24.0, 24.0)).collect() }
    }

    fn blur(&self, r: usize) -> Vec<f32> {
        let pass = |src: &[f32], n: usize, lines: usize, step: usize, jump: usize| {
            let mut out = vec![0.0; src.len()];
            for l in 0..lines {
                let at = |i: usize| src[l * jump + i.min(n - 1) * step];
                let mut sum: f32 = at(0) * r as f32 + (0..=r).map(at).sum::<f32>();
                for i in 0..n {
                    out[l * jump + i * step] = sum / (2 * r + 1) as f32;
                    sum += at(i + r + 1) - at(i.saturating_sub(r));
                }
            }
            out
        };
        let a = pass(&self.px, self.w, self.h, 1, self.w);
        pass(&a, self.h, self.w, self.w, 1)
    }

    fn part(&self, x: i32, y: i32, w: usize, h: usize) -> Gray {
        let mut out = Gray::new(w, h);
        for row in 0..h as i32 {
            let from = y + row;
            if from < 0 || from >= self.h as i32 {
                continue;
            }
            let (a, b) = (x.max(0), (x + w as i32).min(self.w as i32));
            if a < b {
                let n = (b - a) as usize;
                out.px[row as usize * w + (a - x) as usize..][..n].copy_from_slice(&self.px[from as usize * self.w + a as usize..][..n]);
            }
        }
        out
    }
}

fn weights(from: usize, to: usize) -> Vec<(usize, Vec<f32>)> {
    let k = from as f32 / to as f32;
    (0..to).map(|i| {
        let (a, b) = if k >= 1.0 { (i as f32 * k, (i + 1) as f32 * k) } else { let c = (i as f32 + 0.5) * k; ((c - 0.5).max(0.0), (c + 0.5).min(from as f32)) };
        let first = (a as usize).min(from - 1);
        let last = (b.ceil() as usize).clamp(first + 1, from);
        let ws: Vec<f32> = (first..last).map(|j| (b.min(j as f32 + 1.0) - a.max(j as f32)).max(0.0)).collect();
        let sum: f32 = ws.iter().sum::<f32>().max(1e-6);
        (first, ws.into_iter().map(|v| v / sum).collect())
    }).collect()
}

struct Plan {
    w: usize,
    h: usize,
    ahead: [Arc<dyn Fft<f32>>; 2],
    back: [Arc<dyn Fft<f32>>; 2],
}

impl Plan {
    fn new(w: usize, h: usize) -> Self {
        let mut p = FftPlanner::new();
        Plan { w, h, ahead: [p.plan_fft_forward(w), p.plan_fft_forward(h)], back: [p.plan_fft_inverse(w), p.plan_fft_inverse(h)] }
    }

    fn turned(src: &[Complex32], w: usize, h: usize) -> Vec<Complex32> {
        let mut out = vec![Complex32::default(); w * h];
        const B: usize = 32;
        for y0 in (0..h).step_by(B) {
            for x0 in (0..w).step_by(B) {
                for y in y0..(y0 + B).min(h) {
                    for x in x0..(x0 + B).min(w) {
                        out[x * h + y] = src[y * w + x];
                    }
                }
            }
        }
        out
    }

    /// Leaves the result turned on its side. `back` takes it that way.
    fn ahead(&self, g: &Gray) -> Vec<Complex32> {
        let mut a = vec![Complex32::default(); self.w * self.h];
        for y in 0..g.h.min(self.h) {
            for x in 0..g.w.min(self.w) {
                a[y * self.w + x].re = g.px[y * g.w + x];
            }
        }
        self.ahead[0].process(&mut a);
        let mut a = Self::turned(&a, self.w, self.h);
        self.ahead[1].process(&mut a);
        a
    }

    fn back(&self, mut a: Vec<Complex32>) -> Vec<Complex32> {
        self.back[1].process(&mut a);
        let mut a = Self::turned(&a, self.h, self.w);
        self.back[0].process(&mut a);
        a
    }
}

/// A piece of the map, ready to be searched many times.
struct Ground {
    plan: Plan,
    w: usize,
    h: usize,
    edges: Vec<Complex32>,
    power: Vec<Complex32>,
}

impl Ground {
    fn new(g: &Gray) -> Self {
        let plan = Plan::new(g.w.next_power_of_two(), g.h.next_power_of_two());
        let edges = plan.ahead(g);
        let power = plan.ahead(&Gray { w: g.w, h: g.h, px: g.px.iter().map(|v| v * v).collect() });
        Ground { plan, w: g.w, h: g.h, edges, power }
    }

    /// Where `view` fits best. `mask` is 1 where the view shows the map. Gives column, row, score and lead.
    fn find(&self, view: &Gray, mask: &Gray) -> Option<(f32, f32, f32, f32)> {
        if view.w >= self.w || view.h >= self.h {
            return None;
        }
        let n: f32 = mask.px.iter().sum();
        let mean = view.px.iter().zip(&mask.px).map(|(a, b)| a * b).sum::<f32>() / n.max(1.0);
        let view = Gray { w: view.w, h: view.h, px: view.px.iter().zip(&mask.px).map(|(a, b)| (a - mean) * b).collect() };
        let energy: f32 = view.px.iter().map(|v| v * v).sum();
        if n < 200.0 || energy < n {
            return None;
        }
        let (v, m) = (self.plan.ahead(&view), self.plan.ahead(mask));
        let i = Complex32::i();
        // Two answers in one go: how alike they are, and how much there is to compare with.
        let both = (0..v.len()).map(|k| self.edges[k] * v[k].conj() + i * self.power[k] * m[k].conj()).collect();
        let size = (self.plan.w * self.plan.h) as f32;
        let out = self.plan.back(both);
        let score = |x: usize, y: usize| { let c = out[y * self.plan.w + x]; c.re / size / ((c.im / size).max(n * 4.0) * energy).sqrt() };
        let (cols, rows) = (self.w - view.w, self.h - view.h);
        let mut best = (0, 0, f32::MIN);
        for y in 0..rows {
            for x in 0..cols {
                let s = score(x, y);
                if s > best.2 {
                    best = (x, y, s);
                }
            }
        }
        let (bx, by, top) = best;
        let mut next = 0.02f32;
        for y in 0..rows {
            for x in 0..cols {
                if x.abs_diff(bx) > 9 || y.abs_diff(by) > 9 {
                    next = next.max(score(x, y));
                }
            }
        }
        // The peak lies between the dots, so look at its neighbours.
        let between = |a: f32, b: f32, c: f32| { let d = a - 2.0 * b + c; if d < -1e-9 { (0.5 * (a - c) / d).clamp(-0.5, 0.5) } else { 0.0 } };
        let dx = if bx > 0 && bx + 1 < cols { between(score(bx - 1, by), top, score(bx + 1, by)) } else { 0.0 };
        let dy = if by > 0 && by + 1 < rows { between(score(bx, by - 1), top, score(bx, by + 1)) } else { 0.0 };
        Some((bx as f32 + dx, by as f32 + dy, top, top / next))
    }
}

/// The whole map in several sizes.
pub struct Map {
    /// Map units per dot in the sharpest picture, and where its corner lies.
    unit: f32,
    x: f32,
    y: f32,
    sizes: Vec<Gray>,
    whole: Vec<(usize, Ground)>,
}

/// Which part of the screen shows the map, given a point as a share of the width and height.
pub type Mask<'a> = &'a dyn Fn(f32, f32) -> bool;

const FEW: usize = 230;

impl Map {
    pub fn new(g: Gray, unit: f32, x: f32, y: f32) -> Self {
        let half = g.sized(g.w / 2, g.h / 2);
        let quarter = half.sized(half.w / 2, half.h / 2);
        let sizes = vec![g.crisp(), half.crisp(), quarter.crisp()];
        let whole = [1, 2].into_iter().map(|i| (i, Ground::new(&sizes[i]))).collect();
        Map { unit, x, y, sizes, whole }
    }

    fn view(&self, screen: &Gray, size: usize, s: f32, mask: Mask) -> Option<(Gray, Gray, f32)> {
        let unit = self.unit * (1 << size) as f32;
        let (w, h) = ((screen.w as f32 / (unit * s)).round() as usize, (screen.h as f32 / (unit * s)).round() as usize);
        if !(24..3000).contains(&w) || !(14..3000).contains(&h) {
            return None;
        }
        let mut m = Gray::new(w, h);
        for y in 0..h {
            for x in 0..w {
                m.px[y * w + x] = f32::from(mask((x as f32 + 0.5) / w as f32, (y as f32 + 0.5) / h as f32));
            }
        }
        Some((screen.sized(w, h).crisp(), m, unit))
    }

    fn lay(&self, screen: &Gray, view_w: usize, unit: f32, column: f32, row: f32) -> Lay {
        // From the size that was really used after rounding.
        let s = screen.w as f32 / (view_w as f32 * unit);
        Lay { s, x: -(self.x + column * unit) * s, y: -(self.y + row * unit) * s }
    }

    /// Looks everywhere, for a screen that nothing is known about.
    pub fn search(&self, screen: &Gray, mask: Mask, smallest: f32, largest: f32) -> Option<Found> {
        let mut best: Option<Found> = None;
        // From the middle outwards, because most people neither zoom all the way in nor out.
        let steps = ((largest / smallest).ln() / 0.06f32.ln_1p()).ceil() as i32;
        for i in 0..=steps {
            let k = steps / 2 + if i % 2 == 0 { i / 2 } else { -(i + 1) / 2 };
            let s = smallest * 1.06f32.powi(k);
            // The small picture is enough while a lot of the map is in sight.
            let coarse = screen.w as f32 / (self.unit * 4.0 * s) >= 64.0;
            if let Some((size, ground)) = self.whole.iter().find(|(i, _)| *i == if coarse { 2 } else { 1 }) {
                if let Some((v, m, unit)) = self.view(screen, *size, s, mask) {
                    if let Some((c, r, score, lead)) = ground.find(&v, &m) {
                        if best.is_none_or(|b| score * lead.min(2.0) > b.score * b.lead.min(2.0)) {
                            best = Some(Found { lay: self.lay(screen, v.w, unit, c, r), score, lead });
                        }
                    }
                }
            }
            // Good enough to stop looking. The next step checks it more closely.
            if best.is_some_and(|b| b.score > 0.34 && b.lead > 2.2) {
                break;
            }
        }
        let rough = best?;
        self.near(screen, mask, rough.lay, &[0.955, 0.98, 1.0, 1.02, 1.045], 0.1).map(|f| Found { lead: rough.lead, ..f })
    }

    /// Looks around a place where it was a moment ago. `reach` is how far, as a share of the screen.
    pub fn near(&self, screen: &Gray, mask: Mask, was: Lay, zooms: &[f32], reach: f32) -> Option<Found> {
        let across = screen.w as f32 / (self.unit * was.s);
        let size = (0..self.sizes.len()).rev().find(|i| across / (1 << i) as f32 >= FEW as f32).unwrap_or(0);
        let try_at = |lay: Lay, s: f32, reach: f32| -> Option<Found> {
            let (v, m, unit) = self.view(screen, size, s, mask)?;
            // The middle of the screen stays the middle while the size changes.
            let (mx, my) = ((screen.w as f32 / 2.0 - lay.x) / lay.s, (screen.h as f32 / 2.0 - lay.y) / lay.s);
            let (rx, ry) = ((v.w as f32 * reach) as i32 + 4, (v.h as f32 * reach) as i32 + 4);
            let left = ((mx - self.x) / unit - v.w as f32 / 2.0).round() as i32 - rx;
            let top = ((my - self.y) / unit - v.h as f32 / 2.0).round() as i32 - ry;
            let g = Ground::new(&self.sizes[size].part(left, top, v.w + 2 * rx as usize, v.h + 2 * ry as usize));
            let (c, r, score, lead) = g.find(&v, &m)?;
            Some(Found { lay: self.lay(screen, v.w, unit, c + left as f32, r + top as f32), score, lead })
        };
        let better = |a: Option<Found>, b: Option<Found>| match (a, b) { (Some(a), Some(b)) => Some(if b.score > a.score { b } else { a }), (a, b) => a.or(b) };
        let mut best = None;
        for z in zooms {
            best = better(best, try_at(was, was.s * z, reach));
        }
        // Then ever smaller steps in size around the best one.
        for step in [0.012, 0.005] {
            let b = best?;
            for z in [1.0 - step, 1.0 + step] {
                best = better(best, try_at(b.lay, b.lay.s * z, 0.03));
            }
        }
        best
    }

    /// The spot in the middle of a small round map whose size is known. `was` is where that was before.
    pub fn stand(&self, small: &Gray, scale: f32, was: Option<(f32, f32)>) -> Option<(f32, f32)> {
        // Its rim is blurred, and the person's own arrow covers the middle.
        let disc = |x: f32, y: f32| { let d = (x - 0.5).hypot(y - 0.5); d > 0.1 && d < 0.46 };
        let (v, m, unit) = self.view(small, 0, scale, &disc)?;
        let whole = &self.sizes[0];
        let half = (v.w as f32 / 2.0, v.h as f32 / 2.0);
        let spot = |left: i32, top: i32, c: f32, r: f32| (self.x + (left as f32 + c + half.0) * unit, self.y + (top as f32 + r + half.1) * unit);
        if let Some((x, y)) = was {
            let (left, top) = (((x - self.x) / unit - half.0) as i32 - 40, ((y - self.y) / unit - half.1) as i32 - 40);
            if let Some((c, r, score, lead)) = Ground::new(&whole.part(left, top, v.w + 80, v.h + 80)).find(&v, &m) {
                if score > 0.5 && lead > 1.3 {
                    return Some(spot(left, top, c, r));
                }
            }
        }
        // Everywhere, one square after the other. Each overlaps the next, so nothing falls between two.
        const SIDE: usize = 512;
        let (dx, dy) = (SIDE - v.w - 1, SIDE - v.h - 1);
        let mut tops: Vec<(f32, f32, f32, f32)> = Vec::new();
        for top in (0..whole.h).step_by(dy) {
            for left in (0..whole.w).step_by(dx) {
                let g = whole.part(left as i32, top as i32, SIDE, SIDE);
                if g.px.iter().filter(|p| p.abs() > 3.0).count() < SIDE * SIDE / 100 {
                    continue;
                }
                if let Some((c, r, score, lead)) = Ground::new(&g).find(&v, &m) {
                    let (x, y) = spot(left as i32, top as i32, c, r);
                    tops.push((score, lead, x, y));
                }
            }
        }
        tops.sort_by(|a, b| b.0.total_cmp(&a.0));
        let best = *tops.first()?;
        let next = tops.iter().skip(1).find(|t| (t.2 - best.2).hypot(t.3 - best.3) > 10.0 * unit).map_or(0.1, |t| t.0);
        (best.0 > 0.42 && best.1 > 1.25 && best.0 / next > 1.25).then_some((best.2, best.3))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Hills, rivers and rocks out of a few sums.
    fn land(w: usize, h: usize) -> Gray {
        let mut n = 7u32;
        let mut dice = || { n ^= n << 13; n ^= n >> 17; n ^= n << 5; (n % 10_000) as f32 / 10_000.0 };
        let mut g = Gray::new(w, h);
        g.px.fill(110.0);
        for _ in 0..w * h / 500 {
            let (cx, cy, r, v) = (dice() * w as f32, dice() * h as f32, 2.0 + dice() * dice() * 45.0, dice() * 60.0 - 30.0);
            for y in (cy - r).max(0.0) as usize..((cy + r) as usize).min(h) {
                for x in (cx - r).max(0.0) as usize..((cx + r) as usize).min(w) {
                    if (x as f32 - cx).hypot(y as f32 - cy) < r {
                        g.px[y * w + x] += v;
                    }
                }
            }
        }
        g
    }

    /// What a screen would show: the map at some size, tinted.
    fn drawn(g: &Gray, unit: f32, lay: Lay, w: usize, h: usize) -> Gray {
        let mut out = Gray::new(w, h);
        for y in 0..h {
            for x in 0..w {
                let (mx, my) = ((x as f32 + 0.5 - lay.x) / lay.s / unit - 0.5, (y as f32 + 0.5 - lay.y) / lay.s / unit - 0.5);
                let (ix, iy) = (mx.floor(), my.floor());
                let at = |a: f32, b: f32| if a < 0.0 || b < 0.0 || a >= g.w as f32 || b >= g.h as f32 { 0.0 } else { g.px[b as usize * g.w + a as usize] };
                let (fx, fy) = (mx - ix, my - iy);
                let v = (at(ix, iy) * (1.0 - fx) + at(ix + 1.0, iy) * fx) * (1.0 - fy) + (at(ix, iy + 1.0) * (1.0 - fx) + at(ix + 1.0, iy + 1.0) * fx) * fy;
                out.px[y * w + x] = v * 0.7 + x as f32 * 0.03 + 20.0;
            }
        }
        out
    }

    /// The same with icons and a panel on top.
    fn screen(g: &Gray, unit: f32, lay: Lay, w: usize, h: usize) -> Gray {
        let mut out = drawn(g, unit, lay, w, h);
        for y in 0..h {
            for x in 0..w {
                if x < w / 6 {
                    out.px[y * w + x] = 30.0;
                } else if x % 97 < 22 && y % 83 < 22 {
                    out.px[y * w + x] = 235.0;
                }
            }
        }
        out
    }

    fn worst(a: Lay, b: Lay, w: f32, h: f32) -> f32 {
        [(0.0, 0.0), (w, 0.0), (0.0, h), (w, h)].iter().map(|(x, y)| {
            let (mx, my) = ((x - b.x) / b.s, (y - b.y) / b.s);
            (mx * a.s + a.x - x).hypot(my * a.s + a.y - y)
        }).fold(0.0, f32::max)
    }

    #[test]
    fn finds_the_map_anywhere_and_keeps_up_with_it() {
        let g = land(1400, 1100);
        let map = Map::new(g.clone(), 8.0, 0.0, 0.0);
        let all: Mask = &|x, _| x > 0.17;
        let first = Lay { s: 0.45, x: -1700.0, y: -1300.0 };
        let f = map.search(&screen(&g, 8.0, first, 1280, 720), all, 0.25, 1.0).unwrap();
        assert!(f.sure() && worst(f.lay, first, 1280.0, 720.0) < 6.0, "{f:?}");
        let next = Lay { s: 0.49, x: -2150.0, y: -1290.0 };
        let f = map.near(&screen(&g, 8.0, next, 1280, 720), all, f.lay, &[0.87, 0.93, 1.0, 1.07, 1.15], 0.5).unwrap();
        assert!(f.sure() && worst(f.lay, next, 1280.0, 720.0) < 6.0, "{f:?}");
    }

    #[test]
    fn knows_where_the_small_map_is() {
        let g = land(1400, 1100);
        let map = Map::new(g.clone(), 8.0, -500.0, -300.0);
        let at = Lay { s: 0.55, x: -5210.0 * 0.55, y: -3390.0 * 0.55 };
        let small = drawn(&g, 8.0, at, 180, 180);
        let want = (-500.0 + 5210.0 + 90.0 / 0.55, -300.0 + 3390.0 + 90.0 / 0.55);
        for was in [None, Some((want.0 + 60.0, want.1 - 90.0))] {
            let (x, y) = map.stand(&small, 0.55, was).unwrap();
            assert!((x - want.0).hypot(y - want.1) < 10.0, "{x} {y} {want:?}");
        }
    }

    #[test]
    fn is_not_sure_about_something_else() {
        let map = Map::new(land(1400, 1100), 8.0, 0.0, 0.0);
        let mut other = land(700, 420);
        other.px.reverse();
        let f = map.search(&other.sized(1280, 720), &|_, _| true, 0.25, 1.0);
        assert!(!f.is_some_and(|f| f.sure()), "{f:?}");
    }

    /// For trying real pictures by hand: LOOK_MAP is a picture of the map at 8 units a dot, LOOK_AT a list of screens.
    #[test]
    #[ignore]
    fn real_pictures() {
        let open = |p: &str| { let i = image::open(p).unwrap().to_luma8(); Gray { w: i.width() as usize, h: i.height() as usize, px: i.into_raw().into_iter().map(f32::from).collect() } };
        let t = std::time::Instant::now();
        let map = Map::new(open(&std::env::var("LOOK_MAP").unwrap()), 8.0, -24207.0, -16411.0);
        println!("map ready after {:?}", t.elapsed());
        for p in std::env::var("LOOK_SMALL").unwrap_or_default().split(',').filter(|p| !p.is_empty()) {
            let s = open(p);
            // Cut out by hand at a radius of 0.0867 screen heights.
            let h = s.h as f32 / 2.0 / 0.0867;
            for scale in [5.0e-4, 5.2e-4, 5.4e-4, 5.5e-4, 5.6e-4, 5.8e-4, 6.0e-4] {
                let t = std::time::Instant::now();
                println!("mini {p} {scale}: {:?} in {:?}", map.stand(&s, scale * h, None), t.elapsed());
            }
        }
        for p in std::env::var("LOOK_AT").unwrap().split(',') {
            let s = open(p);
            let h = s.h as f32;
            let t = std::time::Instant::now();
            let f = map.search(&s, &|x, y| y > 0.08 && y < 0.9 && x > 0.2, h * 2.5e-4, h * 1.8e-3);
            println!("{p}: {f:?} sure {} in {:?}", f.is_some_and(|f| f.sure()), t.elapsed());
            if let Some(f) = f {
                let t = std::time::Instant::now();
                let n = map.near(&s, &|x, y| y > 0.08 && y < 0.9 && x > 0.2, Lay { x: f.lay.x + 200.0, ..f.lay }, &[1.0], 0.5);
                println!("   next {n:?} in {:?}", t.elapsed());
            }
        }
    }
}
