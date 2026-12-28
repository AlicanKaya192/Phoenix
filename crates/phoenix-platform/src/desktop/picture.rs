//! What a window looks like, as a PNG.

use super::{Area, TruePixels, area_of};
use std::io;
use std::ptr;
use windows_sys::Win32::Foundation::{HWND, RECT};
use windows_sys::Win32::Graphics::Gdi::{
    BLACK_BRUSH, BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject,
    FillRect, GetDC, GetStockObject, HALFTONE, HBITMAP, HDC, ReleaseDC, SRCCOPY, SelectObject,
    SetStretchBltMode, StretchBlt,
};
use windows_sys::Win32::Graphics::GdiPlus::{
    GdipCreateBitmapFromHBITMAP, GdipDisposeImage, GdipSaveImageToStream, GdiplusShutdown,
    GdiplusStartup, GdiplusStartupInput, GpBitmap,
};
use windows_sys::Win32::Storage::Xps::PrintWindow;
use windows_sys::Win32::System::Com::StructuredStorage::{
    CreateStreamOnHGlobal, GetHGlobalFromStream,
};
use windows_sys::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};
use windows_sys::core::GUID;

/// Also draws what a program paints by way of the graphics card, as
/// browsers do.
const WHOLE_CONTENT: u32 = 2;
/// The system's own PNG encoder.
const PNG: GUID = GUID::from_u128(0x557cf406_1a04_11d3_9a73_0000f81ef32e);
const DONE: i32 = 0;

#[derive(Debug, Clone)]
pub struct Picture {
    pub png: Vec<u8>,
    pub width: u32,
    pub height: u32,
    /// The part of the screen it shows.
    pub area: Area,
}

impl Picture {
    /// The place on the screen that a point of the picture shows; `None`
    /// when it lies outside.
    pub fn on_screen(&self, x: u32, y: u32) -> Option<(i32, i32)> {
        let along = |at: u32, of: u32, start: i32, length: u32| {
            let inside = u64::from(at) * u64::from(length) / u64::from(of.max(1));
            (at < of).then_some(start.saturating_add(i32::try_from(inside).ok()?))
        };
        Some((
            along(x, self.width, self.area.left, self.area.width)?,
            along(y, self.height, self.area.top, self.area.height)?,
        ))
    }
}

/// Draws the window, whether or not others cover it, no longer than
/// `longest` pixels on either side. The parts of the screen in `covered` are
/// black in it.
pub fn picture_of(window: isize, longest: u32, covered: &[Area]) -> io::Result<Picture> {
    let _pixels = TruePixels::on_this_thread();
    let area = area_of(window).ok_or_else(|| io::Error::other("the window is not to be seen"))?;
    let (width, height) = fitted(area.width, area.height, longest);
    let screen = Screen::open()?;
    let whole = Canvas::new(&screen, area.width, area.height)?;
    whole.draw(window)?;
    for part in covered {
        whole.blacken(part, &area)?;
    }
    let small = Canvas::new(&screen, width, height)?;
    small.take(&whole)?;
    Ok(Picture {
        png: small.png()?,
        width,
        height,
        area,
    })
}

/// The same of one part of the screen alone, as the window shows it.
pub fn picture_of_part(window: isize, part: Area, longest: u32) -> io::Result<Picture> {
    let _pixels = TruePixels::on_this_thread();
    let area = area_of(window).ok_or_else(|| io::Error::other("the window is not to be seen"))?;
    let screen = Screen::open()?;
    let whole = Canvas::new(&screen, area.width, area.height)?;
    whole.draw(window)?;
    let cut = Canvas::new(&screen, part.width, part.height)?;
    let left = part.left.saturating_sub(area.left);
    let top = part.top.saturating_sub(area.top);
    cut.take_from(&whole, left, top)?;
    let (width, height) = fitted(part.width, part.height, longest);
    let small = Canvas::new(&screen, width, height)?;
    small.take(&cut)?;
    Ok(Picture {
        png: small.png()?,
        width,
        height,
        area: part,
    })
}

fn fitted(width: u32, height: u32, longest: u32) -> (u32, u32) {
    let long = width.max(height);
    if long <= longest {
        return (width, height);
    }
    let shrunk = |side: u32| {
        let side = u64::from(side) * u64::from(longest) / u64::from(long);
        u32::try_from(side).unwrap_or(longest).max(1)
    };
    (shrunk(width), shrunk(height))
}

/// The screen's own context, for canvases of its kind.
struct Screen(HDC);

impl Screen {
    fn open() -> io::Result<Self> {
        // SAFETY: null asks for the whole screen; the context is given back
        // when this is dropped.
        #[allow(unsafe_code)]
        let context = unsafe { GetDC(ptr::null_mut()) };
        if context.is_null() {
            return Err(io::Error::other("there is no screen"));
        }
        Ok(Self(context))
    }
}

impl Drop for Screen {
    fn drop(&mut self) {
        // SAFETY: the context is the one `GetDC` gave for null.
        #[allow(unsafe_code)]
        unsafe {
            ReleaseDC(ptr::null_mut(), self.0)
        };
    }
}

/// A picture in memory that can be drawn on.
struct Canvas {
    context: HDC,
    bitmap: HBITMAP,
    width: i32,
    height: i32,
}

impl Canvas {
    fn new(screen: &Screen, width: u32, height: u32) -> io::Result<Self> {
        let side = |length: u32| i32::try_from(length).map_err(io::Error::other);
        let (width, height) = (side(width)?, side(height)?);
        // SAFETY: both are made here and freed when this is dropped.
        #[allow(unsafe_code)]
        let canvas = unsafe {
            Self {
                context: CreateCompatibleDC(screen.0),
                bitmap: CreateCompatibleBitmap(screen.0, width, height),
                width,
                height,
            }
        };
        if canvas.context.is_null() || canvas.bitmap.is_null() {
            return Err(io::Error::other("there is no room for the picture"));
        }
        // SAFETY: both were made above.
        #[allow(unsafe_code)]
        unsafe {
            SelectObject(canvas.context, canvas.bitmap)
        };
        Ok(canvas)
    }

    /// Draws the window on a canvas of its size.
    fn draw(&self, window: isize) -> io::Result<()> {
        // SAFETY: the canvas is as large as the window and outlives the call.
        #[allow(unsafe_code)]
        let drawn = unsafe { PrintWindow(window as HWND, self.context, WHOLE_CONTENT) };
        if drawn == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    /// Draws over all of this one what `other` shows from that point on.
    fn take_from(&self, other: &Self, left: i32, top: i32) -> io::Result<()> {
        // SAFETY: both contexts live; what lies outside `other` stays empty.
        #[allow(unsafe_code)]
        let done = unsafe {
            BitBlt(
                self.context,
                0,
                0,
                self.width,
                self.height,
                other.context,
                left,
                top,
                SRCCOPY,
            )
        };
        if done == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    /// Blackens what `part` of the screen shows, on a canvas that shows
    /// `area` of it.
    fn blacken(&self, part: &Area, area: &Area) -> io::Result<()> {
        let left = part.left.saturating_sub(area.left);
        let top = part.top.saturating_sub(area.top);
        let place = RECT {
            left,
            top,
            right: left.saturating_add_unsigned(part.width),
            bottom: top.saturating_add_unsigned(part.height),
        };
        // SAFETY: the context lives, and the brush is the system's own. What
        // reaches over the canvas is cut off.
        #[allow(unsafe_code)]
        let done = unsafe { FillRect(self.context, &raw const place, GetStockObject(BLACK_BRUSH)) };
        if done == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    /// Draws all of `other` over all of this one.
    fn take(&self, other: &Self) -> io::Result<()> {
        let is_same = (self.width, self.height) == (other.width, other.height);
        // SAFETY: both contexts live and are as large as is said.
        #[allow(unsafe_code)]
        let done = unsafe {
            if is_same {
                let (width, height) = (self.width, self.height);
                BitBlt(
                    self.context,
                    0,
                    0,
                    width,
                    height,
                    other.context,
                    0,
                    0,
                    SRCCOPY,
                )
            } else {
                SetStretchBltMode(self.context, HALFTONE);
                StretchBlt(
                    self.context,
                    0,
                    0,
                    self.width,
                    self.height,
                    other.context,
                    0,
                    0,
                    other.width,
                    other.height,
                    SRCCOPY,
                )
            }
        };
        if done == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    fn png(&self) -> io::Result<Vec<u8>> {
        let refused = |what: &str| io::Error::other(format!("no PNG: {what}"));
        let start = GdiplusStartupInput {
            GdiplusVersion: 1,
            ..Default::default()
        };
        let mut token = 0;
        let mut image: *mut GpBitmap = ptr::null_mut();
        let mut stream = ptr::null_mut();
        let mut memory = ptr::null_mut();
        // SAFETY: the encoder is started and shut down here. The bitmap is
        // out of use by any other call; image and stream are made and freed
        // here, and the bytes are copied while the memory is locked.
        #[allow(unsafe_code)]
        unsafe {
            if GdiplusStartup(&raw mut token, &raw const start, ptr::null_mut()) != DONE {
                return Err(refused("the encoder does not start"));
            }
            let written = GdipCreateBitmapFromHBITMAP(self.bitmap, ptr::null_mut(), &raw mut image)
                == DONE
                && CreateStreamOnHGlobal(ptr::null_mut(), 1, &raw mut stream) == DONE
                && GdipSaveImageToStream(image.cast(), stream, &PNG, ptr::null()) == DONE
                && GetHGlobalFromStream(stream, &raw mut memory) == DONE;
            let bytes = written.then(|| {
                let start = GlobalLock(memory).cast::<u8>();
                let bytes = if start.is_null() {
                    Vec::new()
                } else {
                    std::slice::from_raw_parts(start, GlobalSize(memory)).to_vec()
                };
                GlobalUnlock(memory);
                bytes
            });
            if !image.is_null() {
                GdipDisposeImage(image.cast());
            }
            super::element::release(stream);
            GdiplusShutdown(token);
            bytes
                .and_then(|mut bytes| {
                    bytes.truncate(end_of_png(&bytes)?);
                    Some(bytes)
                })
                .ok_or_else(|| refused("the encoder gave none"))
        }
    }
}

impl Drop for Canvas {
    fn drop(&mut self) {
        // SAFETY: both were made by `new` and are used by nobody else; null
        // is refused by the system.
        #[allow(unsafe_code)]
        unsafe {
            DeleteDC(self.context);
            DeleteObject(self.bitmap);
        }
    }
}

/// The memory is larger than what was written into it.
fn end_of_png(bytes: &[u8]) -> Option<usize> {
    /// Its last chunk: no length, its name and its check sum.
    const END: &[u8] = &[0, 0, 0, 0, b'I', b'E', b'N', b'D', 0xAE, 0x42, 0x60, 0x82];
    let at = bytes.windows(END.len()).rposition(|part| part == END)?;
    Some(at + END.len())
}
