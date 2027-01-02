//! Finds a picture of a part of a map on the whole map. Plain sums: nothing here knows a screen or a game.
//! Both pictures lose their soft shading first, so a different tint or brightness doesn't matter.

use std::sync::{atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed}, Arc, Mutex};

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

/// `sure` compares how alike the two are with what luck could give: above 1 is no luck.
/// `lead` is how much better this spot is than the next best one within reach.
#[derive(Clone, Copy, Debug)]
pub struct Found {
    pub lay: Lay,
    pub sure: f32,
    pub lead: f32,
}

impl Found {
    fn new(lay: Lay, score: f32, lead: f32, dots: f32) -> Self {
        // The fewer dots there are to compare, the better two unlike pictures can match.
        Found { lay, lead, sure: score / (0.2 + 9.0 / dots.max(1.0).sqrt()) }
    }

    pub fn is_it(&self) -> bool {
        self.sure > 1.0 && self.lead > 1.2
    }
}

impl Gray {
    pub fn new(w: usize, h: usize) -> Self {
        Gray { w, h, px: vec![0.0; w * h] }
    }

    /// Averages down (or stretches) to a new size.
    pub fn sized(&self, w: usize, h: usize) -> Gray {
        self.cut(w, h, self.w as f32 / w as f32, self.h as f32 / h as f32)
    }

    /// The same, but every new dot covers exactly `kx` by `ky` old ones, counted from the top left corner.
    fn cut(&self, w: usize, h: usize, kx: f32, ky: f32) -> Gray {
        let across = weights(self.w, w, kx);
        let down = weights(self.h, h, ky);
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

/// How far `now` has moved against `before`, in dots, and how alike the two are. Only for small round pictures of the same size.
pub fn moved(before: &Gray, now: &Gray) -> Option<(f32, f32)> {
    const REACH: i32 = 12;
    if (before.w, before.h) != (now.w, now.h) || before.w < 60 {
        return None;
    }
    let (a, b) = (before.crisp(), now.crisp());
    let (w, h) = (a.w as i32, a.h as i32);
    let ring: Vec<(i32, i32)> = (REACH..h - REACH).flat_map(|y| (REACH..w - REACH).map(move |x| (x, y))).filter(|(x, y)| { let d = (*x as f32 / w as f32 - 0.5).hypot(*y as f32 / h as f32 - 0.5); d > 0.1 && d < 0.46 }).collect();
    let mut best = (0.0, f32::MIN);
    for dy in -REACH..=REACH {
        for dx in -REACH..=REACH {
            let (mut ab, mut aa, mut bb) = (0.0f32, 1.0f32, 1.0f32);
            for (x, y) in &ring {
                let (p, q) = (a.px[(y * w + x) as usize], b.px[((y + dy) * w + x + dx) as usize]);
                ab += p * q;
                aa += p * p;
                bb += q * q;
            }
            let score = ab / (aa * bb).sqrt();
            if score > best.1 {
                best = ((dx as f32).hypot(dy as f32), score);
            }
        }
    }
    Some(best)
}

fn weights(from: usize, to: usize, k: f32) -> Vec<(usize, Vec<f32>)> {
    (0..to).map(|i| {
        let (a, b) = if k >= 1.0 { (i as f32 * k, (i + 1) as f32 * k) } else { let c = (i as f32 + 0.5) * k; ((c - 0.5).max(0.0), (c + 0.5).min(from as f32)) };
        let first = (a as usize).min(from - 1);
        let last = (b.ceil() as usize).max(first + 1).min(from);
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
    plan: Arc<Plan>,
    w: usize,
    h: usize,
    edges: Vec<Complex32>,
    power: Vec<Complex32>,
}

impl Ground {
    fn new(g: &Gray) -> Self {
        Self::with(Arc::new(Plan::new(g.w.next_power_of_two(), g.h.next_power_of_two())), g)
    }

    fn with(plan: Arc<Plan>, g: &Gray) -> Self {
        let edges = plan.ahead(g);
        let power = plan.ahead(&Gray { w: g.w, h: g.h, px: g.px.iter().map(|v| v * v).collect() });
        Ground { plan, w: g.w, h: g.h, edges, power }
    }

    /// How well a view fits at every place, row by row, and how wide a row is.
    fn scores(&self, v: &View) -> Option<(Vec<f32>, usize)> {
        if v.w >= self.w || v.h >= self.h {
            return None;
        }
        let i = Complex32::i();
        // Two answers in one go: how alike they are, and how much there is to compare with.
        let both = (0..v.edges.len()).map(|k| self.edges[k] * v.edges[k].conj() + i * self.power[k] * v.mask[k].conj()).collect();
        let size = (self.plan.w * self.plan.h) as f32;
        let out = self.plan.back(both);
        let (cols, rows) = (self.w - v.w, self.h - v.h);
        let mut all = Vec::with_capacity(cols * rows);
        for row in out.chunks_exact(self.plan.w).take(rows) {
            all.extend(row[..cols].iter().map(|c| c.re / size / ((c.im / size).max(v.dots * 4.0) * v.energy).sqrt()));
        }
        Some((all, cols))
    }

    /// Where `view` fits best: column, row, score and lead.
    fn find(&self, view: &Gray, mask: &Gray) -> Option<(f32, f32, f32, f32)> {
        let (all, cols) = self.scores(&View::new(&self.plan, view, mask)?)?;
        let rows = all.len() / cols;
        let score = |x: usize, y: usize| all[y * cols + x];
        let at = (0..all.len()).max_by(|a, b| all[*a].total_cmp(&all[*b]))?;
        let (bx, by, top) = (at % cols, at / cols, all[at]);
        let mut next = 0.02f32;
        for (y, row) in all.chunks_exact(cols).enumerate() {
            for (x, v) in row.iter().enumerate() {
                if *v > next && (x.abs_diff(bx) > 9 || y.abs_diff(by) > 9) {
                    next = *v;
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

/// A picture made ready for one plan. The mask is 1 where it shows the map.
struct View {
    w: usize,
    h: usize,
    dots: f32,
    energy: f32,
    edges: Vec<Complex32>,
    mask: Vec<Complex32>,
}

impl View {
    fn new(plan: &Plan, view: &Gray, mask: &Gray) -> Option<Self> {
        if view.w > plan.w || view.h > plan.h {
            return None;
        }
        let dots: f32 = mask.px.iter().sum();
        let mean = view.px.iter().zip(&mask.px).map(|(a, b)| a * b).sum::<f32>() / dots.max(1.0);
        let even = Gray { w: view.w, h: view.h, px: view.px.iter().zip(&mask.px).map(|(a, b)| (a - mean) * b).collect() };
        let energy: f32 = even.px.iter().map(|v| v * v).sum();
        (dots >= 200.0 && energy >= dots).then(|| View { w: view.w, h: view.h, dots, energy, edges: plan.ahead(&even), mask: plan.ahead(mask) })
    }
}

/// A whole map cut into squares that overlap, because many small sums are faster than one big one, and the sea can be left out.
struct Blocks {
    plan: Arc<Plan>,
    all: Vec<(usize, usize, Ground)>,
}

const SIDE: usize = 512;
/// The widest view that fits between the squares without a gap.
const WIDEST: usize = 136;

impl Blocks {
    fn new(g: &Gray) -> Self {
        let plan = Arc::new(Plan::new(SIDE, SIDE));
        let mut all = Vec::new();
        for y in (0..g.h).step_by(SIDE - WIDEST) {
            for x in (0..g.w).step_by(SIDE - WIDEST) {
                let part = g.part(x as i32, y as i32, SIDE, SIDE);
                if part.px.iter().filter(|p| p.abs() > 3.0).count() > SIDE * SIDE / 100 {
                    all.push((x, y, Ground::with(plan.clone(), &part)));
                }
            }
        }
        Blocks { plan, all }
    }

    /// The `n` best places that aren't next to each other: column, row, score.
    fn tops(&self, view: &Gray, mask: &Gray, n: usize) -> Vec<(f32, f32, f32)> {
        let Some(v) = View::new(&self.plan, view, mask) else { return Vec::new() };
        let mut tops: Vec<(f32, f32, f32)> = Vec::new();
        for (left, top, ground) in &self.all {
            let Some((mut all, cols)) = ground.scores(&v) else { continue };
            for _ in 0..n {
                let Some(at) = (0..all.len()).max_by(|a, b| all[*a].total_cmp(&all[*b])) else { break };
                let (bx, by, score) = (at % cols, at / cols, all[at]);
                if tops.len() >= 3 * n && tops.iter().all(|t| t.2 > score) {
                    break;
                }
                tops.push(((left + bx) as f32, (top + by) as f32, score));
                for y in by.saturating_sub(6)..(by + 7).min(all.len() / cols) {
                    all[y * cols..][bx.saturating_sub(6)..(bx + 7).min(cols)].fill(-1.0);
                }
            }
        }
        tops.sort_by(|a, b| b.2.total_cmp(&a.2));
        let mut out: Vec<(f32, f32, f32)> = Vec::new();
        for t in tops {
            if out.len() < n && out.iter().all(|o| (o.0 - t.0).hypot(o.1 - t.1) > 6.0) {
                out.push(t);
            }
        }
        out
    }
}

/// The whole map in several sizes.
pub struct Map {
    /// Map units per dot in the sharpest picture, and where its corner lies.
    unit: f32,
    x: f32,
    y: f32,
    sizes: Vec<Gray>,
    whole: Vec<(usize, Blocks)>,
}

/// Which part of the screen shows the map, given a point as a share of the width and height.
pub type Mask<'a> = &'a (dyn Fn(f32, f32) -> bool + Sync);

const FEW: usize = 230;
/// A place this sure needs no comparing with others.
const CLEAR: f32 = 1.55;

impl Map {
    pub fn new(g: Gray, unit: f32, x: f32, y: f32) -> Self {
        let half = g.sized(g.w / 2, g.h / 2);
        let quarter = half.sized(half.w / 2, half.h / 2);
        let sizes = vec![g.crisp(), half.crisp(), quarter.crisp()];
        let whole = [1, 2].into_iter().map(|i| (i, Blocks::new(&sizes[i]))).collect();
        Map { unit, x, y, sizes, whole }
    }

    fn view(&self, screen: &Gray, size: usize, s: f32, mask: Mask) -> Option<(Gray, Gray, f32)> {
        let unit = self.unit * (1 << size) as f32;
        // Exactly this size, because rounding it would put far away pins several dots off.
        let k = unit * s;
        let (w, h) = ((screen.w as f32 / k + 0.01) as usize, (screen.h as f32 / k + 0.01) as usize);
        if !(24..3000).contains(&w) || !(14..3000).contains(&h) {
            return None;
        }
        let mut m = Gray::new(w, h);
        for y in 0..h {
            for x in 0..w {
                m.px[y * w + x] = f32::from(mask((x as f32 + 0.5) * k / screen.w as f32, (y as f32 + 0.5) * k / screen.h as f32));
            }
        }
        Some((screen.cut(w, h, k, k).crisp(), m, unit))
    }

    fn lay(&self, s: f32, unit: f32, column: f32, row: f32) -> Lay {
        Lay { s, x: -(self.x + column * unit) * s, y: -(self.y + row * unit) * s }
    }

    /// Looks everywhere, for a screen that nothing is known about. `stop` is asked now and then.
    pub fn search(&self, screen: &Gray, mask: Mask, smallest: f32, largest: f32, first: Option<f32>, begin: fn(), stop: &(dyn Fn() -> bool + Sync)) -> Option<Found> {
        const STEP: f32 = 1.07;
        let steps = ((largest / smallest).ln() / STEP.ln()).ceil() as usize;
        // From the size it had last time outwards, or else from the middle.
        let start = first.map_or(steps / 2, |s| ((s / smallest).max(1.0).ln() / STEP.ln()).round() as usize);
        let mut order: Vec<usize> = (0..=steps).collect();
        order.sort_by_key(|k| k.abs_diff(start));
        let next = AtomicUsize::new(0);
        // Every place that looked promising, and the first one that is beyond doubt.
        let seen: Mutex<Vec<Found>> = Mutex::new(Vec::new());
        let done = AtomicBool::new(false);
        let hands = std::thread::available_parallelism().map_or(1, |n| (n.get() / 3).clamp(1, 3));
        let work = || {
            while !done.load(Relaxed) && !stop() {
                let Some(k) = order.get(next.fetch_add(1, Relaxed)) else { return };
                let s = smallest * STEP.powi(*k as i32);
                // The smallest picture that still shows enough of the map.
                let across = screen.w as f32 / (self.unit * s);
                let Some((size, ground)) = self.whole.iter().rev().find(|(i, _)| across / (1 << i) as f32 >= 64.0).or(self.whole.first()) else { return };
                let Some((v, m, unit)) = self.view(screen, *size, s, mask) else { continue };
                for (c, r, _) in ground.tops(&v, &m, 3) {
                    // A closer look tells the right one from the lucky ones.
                    let lay = self.lay(s, unit, c, r);
                    let Some(f) = [0.98, 1.0, 1.02].iter().filter_map(|z| self.closely(screen, mask, lay, lay.s * z, 0.02)).max_by(|a, b| a.sure.total_cmp(&b.sure)) else { continue };
                    let mut seen = seen.lock().unwrap();
                    seen.push(f);
                    if f.sure > CLEAR {
                        done.store(true, Relaxed);
                    }
                }
            }
        };
        std::thread::scope(|t| {
            for _ in 1..hands {
                t.spawn(|| {
                    begin();
                    work();
                });
            }
            work();
        });
        let mut seen = seen.into_inner().unwrap();
        seen.sort_by(|a, b| b.sure.total_cmp(&a.sure));
        let best = *seen.first()?;
        let middle = |l: Lay| ((screen.w as f32 / 2.0 - l.x) / l.s, (screen.h as f32 / 2.0 - l.y) / l.s);
        let (x, y) = middle(best.lay);
        let other = seen.iter().find(|f| { let (a, b) = middle(f.lay); (a - x).hypot(b - y) > 0.1 * screen.w as f32 / best.lay.s }).map_or(0.05, |f| f.sure.max(0.05));
        // Only the one that won is worth measuring to the last bit.
        let fine = self.near(screen, mask, best.lay, &[1.0], 0.02).filter(|f| f.sure > best.sure).unwrap_or(best);
        Some(Found { lead: best.sure / other, ..fine })
    }

    /// Compares closely at one size. `reach` is how far around, as a share of the screen.
    fn closely(&self, screen: &Gray, mask: Mask, lay: Lay, s: f32, reach: f32) -> Option<Found> {
        let across = screen.w as f32 / (self.unit * lay.s);
        let size = (0..self.sizes.len()).rev().find(|i| across / (1 << i) as f32 >= FEW as f32).unwrap_or(0);
        let (v, m, unit) = self.view(screen, size, s, mask)?;
        // The middle of the screen stays the middle while the size changes.
        let (mx, my) = ((screen.w as f32 / 2.0 - lay.x) / lay.s, (screen.h as f32 / 2.0 - lay.y) / lay.s);
        let (rx, ry) = ((v.w as f32 * reach) as i32 + 4, (v.h as f32 * reach) as i32 + 4);
        let left = ((mx - self.x - screen.w as f32 / 2.0 / s) / unit).round() as i32 - rx;
        let top = ((my - self.y - screen.h as f32 / 2.0 / s) / unit).round() as i32 - ry;
        let g = Ground::new(&self.sizes[size].part(left, top, v.w + 2 * rx as usize, v.h + 2 * ry as usize));
        let (c, r, score, lead) = g.find(&v, &m)?;
        Some(Found::new(self.lay(s, unit, c + left as f32, r + top as f32), score, lead, m.px.iter().sum()))
    }

    /// Looks around a place where it was a moment ago.
    pub fn near(&self, screen: &Gray, mask: Mask, was: Lay, zooms: &[f32], reach: f32) -> Option<Found> {
        let better = |a: Option<Found>, b: Option<Found>| match (a, b) { (Some(a), Some(b)) => Some(if b.sure > a.sure { b } else { a }), (a, b) => a.or(b) };
        let mut best = None;
        for z in zooms {
            best = better(best, self.closely(screen, mask, was, was.s * z, reach));
        }
        // Then smaller steps in size around the best one.
        for step in [0.012, 0.005] {
            let b = best?;
            for z in [1.0 - step, 1.0 + step] {
                best = better(best, self.closely(screen, mask, b.lay, b.lay.s * z, 0.03));
            }
        }
        best.map(|b| Found { lay: self.settle(screen, mask, b.lay).unwrap_or(b.lay), ..b })
    }

    /// The quick way, for a map that only moved a little and kept about its size.
    pub fn step(&self, screen: &Gray, mask: Mask, was: Lay, reach: f32) -> Option<Found> {
        let f = self.closely(screen, mask, was, was.s, reach)?;
        Some(Found { lay: self.settle(screen, mask, f.lay)?, ..f })
    }

    /// Pulls a place that is nearly right exactly into place. Comparing whole pictures can't tell sizes one percent apart,
    /// which is a dozen dots at the edge of the screen. This one asks at every dot which way it would have to move.
    fn settle(&self, screen: &Gray, mask: Mask, lay: Lay) -> Option<Lay> {
        let across = screen.w as f32 / (self.unit * lay.s);
        let size = (0..self.sizes.len()).rev().find(|i| across / (1 << i) as f32 >= FEW as f32).unwrap_or(0);
        let (v, m, unit) = self.view(screen, size, lay.s, mask)?;
        let g = &self.sizes[size];
        let read = |x: f32, y: f32| {
            let (c, r) = (x.floor(), y.floor());
            if c < 0.0 || r < 0.0 || c as usize + 1 >= g.w || r as usize + 1 >= g.h {
                return None;
            }
            let (i, fx, fy) = (r as usize * g.w + c as usize, x - c, y - r);
            let (a, b, c, d) = (g.px[i], g.px[i + 1], g.px[i + g.w], g.px[i + g.w + 1]);
            Some((a * (1.0 - fx) + b * fx) * (1.0 - fy) + (c * (1.0 - fx) + d * fx) * fy)
        };
        // The middle of the screen on the map picture, counted from the middle of a dot. `grow` is how much larger the view really is.
        let half = (screen.w as f32 / 2.0 / (unit * lay.s), screen.h as f32 / 2.0 / (unit * lay.s));
        let mut mid = ((-lay.x / lay.s - self.x) / unit + half.0 - 0.5, (-lay.y / lay.s - self.y) / unit + half.1 - 0.5);
        let mut grow = 1.0f32;
        let start = mid;
        for _ in 0..8 {
            let mut a = [[0.0f64; 3]; 3];
            let mut b = [0.0f64; 3];
            let (mut vv, mut vm) = (1.0f64, 0.0f64);
            let mut all = Vec::with_capacity(v.px.len());
            for y in 0..v.h {
                for x in 0..v.w {
                    let i = y * v.w + x;
                    if m.px[i] == 0.0 {
                        continue;
                    }
                    let (dx, dy) = (x as f32 + 0.5 - half.0, y as f32 + 0.5 - half.1);
                    let (px, py) = (mid.0 + dx * grow, mid.1 + dy * grow);
                    let (Some(here), Some(l), Some(r), Some(u), Some(d)) = (read(px, py), read(px - 1.0, py), read(px + 1.0, py), read(px, py - 1.0), read(px, py + 1.0)) else { continue };
                    let (gx, gy) = ((r - l) / 2.0, (d - u) / 2.0);
                    vv += f64::from(v.px[i] * v.px[i]);
                    vm += f64::from(v.px[i] * here);
                    all.push((v.px[i], here, [gx, gy, gx * dx + gy * dy]));
                }
            }
            // The game draws its map a little softer or stronger than the website.
            let gain = (vm / vv) as f32;
            if gain <= 0.05 {
                return None;
            }
            for (seen, here, by) in all {
                let e = seen * gain - here;
                // Signs and names that only one of the two shows shouldn't pull.
                let w = f64::from(1.0 / (1.0 + (e / 5.0).powi(2)));
                for i in 0..3 {
                    for j in 0..3 {
                        a[i][j] += w * f64::from(by[i] * by[j]);
                    }
                    b[i] += w * f64::from(by[i] * e);
                }
            }
            let det = |m: &[[f64; 3]; 3]| m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
            let whole = det(&a);
            if whole.abs() < 1e-3 {
                return None;
            }
            let step = [0, 1, 2].map(|k| { let mut c = a; for i in 0..3 { c[i][k] = b[i]; } (det(&c) / whole) as f32 });
            mid = (mid.0 + step[0], mid.1 + step[1]);
            grow += step[2];
            // It is only meant to finish the last bit. Anything further is a wrong track.
            if (grow - 1.0).abs() > 0.07 || (mid.0 - start.0).hypot(mid.1 - start.1) > 3.0 {
                return None;
            }
            if step[0].abs() + step[1].abs() < 0.004 && step[2].abs() < 0.00005 {
                break;
            }
        }
        let s = lay.s / grow;
        let corner = (mid.0 + 0.5 - half.0 * grow, mid.1 + 0.5 - half.1 * grow);
        Some(Lay { s, x: -(self.x + corner.0 * unit) * s, y: -(self.y + corner.1 * unit) * s })
    }

    /// The spot in the middle of a small round map whose size is known. `was` is where that was before.
    pub fn stand(&self, small: &Gray, scale: f32, was: Option<(f32, f32)>) -> Option<(f32, f32)> {
        // Its rim is blurred, and the person's own arrow covers the middle.
        let disc = |x: f32, y: f32| { let d = (x - 0.5).hypot(y - 0.5); d > 0.1 && d < 0.46 };
        let (v, m, unit) = self.view(small, 0, scale, &disc)?;
        let whole = &self.sizes[0];
        let half = (small.w as f32 / 2.0 / (unit * scale), small.h as f32 / 2.0 / (unit * scale));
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
        let f = map.search(&screen(&g, 8.0, first, 1280, 720), all, 0.25, 1.0, None, || {}, &|| false).unwrap();
        assert!(f.is_it() && worst(f.lay, first, 1280.0, 720.0) < 6.0, "{f:?}");
        let next = Lay { s: 0.49, x: -2150.0, y: -1290.0 };
        let f = map.near(&screen(&g, 8.0, next, 1280, 720), all, f.lay, &[0.87, 0.93, 1.0, 1.07, 1.15], 0.5).unwrap();
        assert!(f.is_it() && worst(f.lay, next, 1280.0, 720.0) < 6.0, "{f:?}");
        let last = Lay { x: next.x + 40.0, y: next.y - 25.0, ..next };
        let f = map.step(&screen(&g, 8.0, last, 1280, 720), all, f.lay, 0.12).unwrap();
        assert!(f.is_it() && worst(f.lay, last, 1280.0, 720.0) < 6.0, "{f:?}");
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
    fn tells_standing_still_from_walking() {
        let g = land(700, 500);
        let small = |x: f32| drawn(&g, 8.0, Lay { s: 0.6, x: -1500.0 * 0.6 - x, y: -900.0 }, 188, 188);
        let (far, score) = moved(&small(0.0), &small(0.4)).unwrap();
        assert!(far < 1.1 && score > 0.9, "{far} {score}");
        let (far, score) = moved(&small(0.0), &small(5.0)).unwrap();
        assert!((far - 5.0).abs() < 0.6 && score > 0.9, "{far} {score}");
        assert!(moved(&small(0.0), &small(400.0)).unwrap().1 < 0.6);
    }

    #[test]
    fn is_not_sure_about_something_else() {
        let map = Map::new(land(1400, 1100), 8.0, 0.0, 0.0);
        let mut other = land(700, 420);
        other.px.reverse();
        let f = map.search(&other.sized(1280, 720), &|_, _| true, 0.25, 1.0, None, || {}, &|| false);
        assert!(!f.is_some_and(|f| f.is_it()), "{f:?}");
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
            let f = map.search(&s, &|x, y| y > 0.08 && y < 0.9 && x > 0.2, h * 2.8e-4, h * 3.4e-3, None, || {}, &|| false);
            println!("{p}: {f:?} sure {} in {:?}", f.is_some_and(|f| f.is_it()), t.elapsed());
            if let Some(f) = f {
                let t = std::time::Instant::now();
                let n = map.near(&s, &|x, y| y > 0.08 && y < 0.9 && x > 0.2, Lay { x: f.lay.x + 200.0, ..f.lay }, &[1.0], 0.5);
                println!("   next {n:?} in {:?}", t.elapsed());
            }
        }
    }
}
