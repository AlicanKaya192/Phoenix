/// What the models paint over. It need not be secret, only even.
pub struct Noise(u64);

impl Noise {
    pub fn new() -> Self {
        Self(0x9e37_79b9_7f4a_7c15)
    }

    fn even(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut it = self.0;
        it = (it ^ (it >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        it = (it ^ (it >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        it ^= it >> 31;
        ((it >> 40) as f32 + 0.5) / (1_u64 << 24) as f32
    }

    /// So many of the bell curve around zero.
    pub fn take(&mut self, count: usize) -> Vec<f32> {
        (0..count)
            .map(|_| {
                let (far, turn) = (self.even(), self.even());
                (-2.0 * far.ln()).sqrt() * (std::f32::consts::TAU * turn).cos()
            })
            .collect()
    }
}
