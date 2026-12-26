//! Holding the mouse still while it moves something in the room's browser: games and 3D pages need how far it went, not where it is.
use gpui::{Pixels, Point, Window};

#[cfg(windows)]
mod os {
    use windows_sys::Win32::{Foundation::POINT, UI::WindowsAndMessaging::{GetCursorPos, SetCursorPos}};
    pub const CAN: bool = true;
    pub fn at() -> Option<(i32, i32)> { let mut p = POINT { x: 0, y: 0 }; (unsafe { GetCursorPos(&mut p) } != 0).then_some((p.x, p.y)) }
    pub fn put(p: (i32, i32)) { unsafe { SetCursorPos(p.0, p.1); } }
}
#[cfg(not(windows))]
mod os { pub const CAN: bool = false; pub fn at() -> Option<(i32, i32)> { None } pub fn put(_: (i32, i32)) {} }

pub const CAN: bool = os::CAN;
pub struct Lock { home: (i32, i32), back: (i32, i32), scale: f32 }
impl Lock {
    /// `middle`: where in the window it is kept.
    pub fn new(window: &Window, middle: Point<Pixels>) -> Option<Self> {
        let back = os::at()?; let scale = window.scale_factor(); let d = middle - window.mouse_position();
        let home = (back.0 + (f32::from(d.x) * scale) as i32, back.1 + (f32::from(d.y) * scale) as i32); os::put(home); Some(Self { home, back, scale })
    }
    /// How far it went since it was last asked, in the window's own points.
    pub fn moved(&self) -> (f32, f32) { let Some(p) = os::at() else { return (0., 0.) }; let d = (p.0 - self.home.0, p.1 - self.home.1); if d != (0, 0) { os::put(self.home) } (d.0 as f32 / self.scale, d.1 as f32 / self.scale) }
}
impl Drop for Lock { fn drop(&mut self) { os::put(self.back) } }
