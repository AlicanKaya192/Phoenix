//! The part of Windows that runs models: ONNX Runtime, by the table of its
//! functions, whose order never changes.
#![allow(unsafe_code)]

use crate::Card;
use std::ffi::{CStr, c_char, c_int, c_void};
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use std::ptr;
use windows_sys::Win32::System::LibraryLoader::{
    GetProcAddress, LOAD_LIBRARY_SEARCH_SYSTEM32, LoadLibraryExW,
};
use windows_sys::core::w;

/// Everything used here is as old as this. A newer system still has it.
const VERSION: u32 = 11;

const GET_ERROR_MESSAGE: usize = 2;
const CREATE_ENV: usize = 3;
const CREATE_SESSION: usize = 7;
const RUN: usize = 9;
const CREATE_SESSION_OPTIONS: usize = 10;
const DISABLE_MEM_PATTERN: usize = 17;
const SET_INTRA_OP_NUM_THREADS: usize = 24;
const CREATE_TENSOR_WITH_DATA: usize = 49;
const GET_TENSOR_MUTABLE_DATA: usize = 51;
const GET_ELEMENT_TYPE: usize = 60;
const GET_DIMENSIONS_COUNT: usize = 61;
const GET_DIMENSIONS: usize = 62;
const GET_TENSOR_TYPE_AND_SHAPE: usize = 65;
const CREATE_MEMORY_INFO: usize = 68;
const CREATE_CPU_MEMORY_INFO: usize = 69;
const ALLOCATOR_FREE: usize = 76;
const GET_ALLOCATOR: usize = 78;
const RELEASE_ENV: usize = 92;
const RELEASE_STATUS: usize = 93;
const RELEASE_MEMORY_INFO: usize = 94;
const RELEASE_SESSION: usize = 95;
const RELEASE_VALUE: usize = 96;
const RELEASE_TENSOR_TYPE_AND_SHAPE: usize = 99;
const RELEASE_SESSION_OPTIONS: usize = 100;
const ADD_SESSION_CONFIG_ENTRY: usize = 130;
const RUN_WITH_BINDING: usize = 133;
const CREATE_IO_BINDING: usize = 134;
const RELEASE_IO_BINDING: usize = 135;
const BIND_INPUT: usize = 136;
const BIND_OUTPUT_TO_DEVICE: usize = 138;
const GET_BOUND_OUTPUT_VALUES: usize = 140;

const LOGS_ERRORS: c_int = 3;
const DEVICE_ALLOCATOR: c_int = 0;
const ARENA_ALLOCATOR: c_int = 1;
const DEFAULT_MEMORY: c_int = 0;
const FLOAT: c_int = 1;
const INT64: c_int = 7;
const FLOAT16: c_int = 10;

type Status = *mut c_void;
type Release = unsafe extern "system" fn(*mut c_void);
type Make = unsafe extern "system" fn(*mut *mut c_void) -> Status;

/// What goes into a model.
pub enum Tensor<'a> {
    Floats(&'a [f32], &'a [i64]),
    Whole(&'a [i64], &'a [i64]),
    /// What another model gave, or this one before.
    Given(&'a Value),
}

/// Where the models run.
#[derive(Debug, Clone, Copy)]
pub enum On {
    /// With so many threads.
    Processor(usize),
    Graphics(Card),
}

/// What comes out of one, as the runtime keeps it.
pub struct Value(Owned);

/// What comes out of one, read.
#[derive(Clone)]
pub struct Floats {
    pub data: Vec<f32>,
    pub shape: Vec<i64>,
}

#[derive(Clone, Copy)]
struct Table(*const *const c_void);

impl Table {
    /// SAFETY: `F` has to be the type of the function at that place.
    unsafe fn function<F: Copy>(self, place: usize) -> F {
        const { assert!(size_of::<F>() == size_of::<*const c_void>()) };
        unsafe { *self.0.add(place).cast::<F>() }
    }

    fn told(self, status: Status) -> io::Result<()> {
        if status.is_null() {
            return Ok(());
        }
        type Message = unsafe extern "system" fn(Status) -> *const c_char;
        // SAFETY: a status that is not null has a message, which is copied
        // before the status is given back.
        let message = unsafe {
            let message: Message = self.function(GET_ERROR_MESSAGE);
            let copied = CStr::from_ptr(message(status))
                .to_string_lossy()
                .into_owned();
            self.function::<Release>(RELEASE_STATUS)(status);
            copied
        };
        Err(io::Error::other(message))
    }
}

/// A thing of the runtime's that is given back once.
struct Owned {
    table: Table,
    release: usize,
    it: *mut c_void,
}

impl Owned {
    fn none(table: Table, release: usize) -> Self {
        let it = ptr::null_mut();
        Self { table, release, it }
    }
}

impl Drop for Owned {
    fn drop(&mut self) {
        if !self.it.is_null() {
            // SAFETY: it was made by the runtime, and nobody uses it later.
            unsafe { self.table.function::<Release>(self.release)(self.it) }
        }
    }
}

pub struct Runtime {
    memory: Owned,
    /// That of the card; none when the models run without one.
    card_memory: Option<Owned>,
    options: Owned,
    environment: Owned,
    table: Table,
}

pub struct Model {
    session: Owned,
}

// SAFETY: the runtime may be used from any thread; `Model` is only ever run
// through `&mut`.
unsafe impl Send for Runtime {}
unsafe impl Send for Model {}
unsafe impl Send for Value {}

impl Runtime {
    /// `NotFound` where Windows does not have that part.
    pub fn open(on: On) -> io::Result<Self> {
        type GetBase = unsafe extern "system" fn() -> *const Base;
        #[repr(C)]
        struct Base {
            get_table: unsafe extern "system" fn(u32) -> *const *const c_void,
            _version: *const c_void,
        }
        type CreateEnv =
            unsafe extern "system" fn(c_int, *const c_char, *mut *mut c_void) -> Status;
        type SetThreads = unsafe extern "system" fn(*mut c_void, c_int) -> Status;
        type AddEntry =
            unsafe extern "system" fn(*mut c_void, *const c_char, *const c_char) -> Status;
        type Append = unsafe extern "system" fn(*mut c_void, c_int) -> Status;
        type Change = unsafe extern "system" fn(*mut c_void) -> Status;
        type CreateNamedMemory = unsafe extern "system" fn(
            *const c_char,
            c_int,
            c_int,
            c_int,
            *mut *mut c_void,
        ) -> Status;
        type CreateMemory = unsafe extern "system" fn(c_int, c_int, *mut *mut c_void) -> Status;
        let absent = || io::Error::from(io::ErrorKind::NotFound);
        // SAFETY: only the folder of the system is searched. Each function
        // has the type its header gives it, and what it writes to is ours.
        unsafe {
            let library = LoadLibraryExW(
                w!("onnxruntime.dll"),
                ptr::null_mut(),
                LOAD_LIBRARY_SEARCH_SYSTEM32,
            );
            if library.is_null() {
                return Err(absent());
            }
            let base =
                GetProcAddress(library, c"OrtGetApiBase".as_ptr().cast()).ok_or_else(absent)?;
            let base = std::mem::transmute::<unsafe extern "system" fn() -> isize, GetBase>(base)();
            let table = ((*base).get_table)(VERSION);
            if table.is_null() {
                return Err(absent());
            }
            let table = Table(table);
            let mut environment = Owned::none(table, RELEASE_ENV);
            table.told(table.function::<CreateEnv>(CREATE_ENV)(
                LOGS_ERRORS,
                c"phoenix".as_ptr(),
                &raw mut environment.it,
            ))?;
            let mut options = Owned::none(table, RELEASE_SESSION_OPTIONS);
            table.told(table.function::<Make>(CREATE_SESSION_OPTIONS)(
                &raw mut options.it,
            ))?;
            let threads = match on {
                On::Processor(threads) => threads,
                On::Graphics(card) => {
                    let append = GetProcAddress(
                        library,
                        c"OrtSessionOptionsAppendExecutionProvider_DML"
                            .as_ptr()
                            .cast(),
                    )
                    .ok_or_else(absent)?;
                    let append =
                        std::mem::transmute::<unsafe extern "system" fn() -> isize, Append>(append);
                    // The card does not work with it.
                    table.told(table.function::<Change>(DISABLE_MEM_PATTERN)(options.it))?;
                    table.told(append(options.it, card.place))?;
                    1
                }
            };
            table.told(table.function::<SetThreads>(SET_INTRA_OP_NUM_THREADS)(
                options.it,
                c_int::try_from(threads).unwrap_or(1),
            ))?;
            // Else its threads keep a processor busy while nothing is said.
            table.told(table.function::<AddEntry>(ADD_SESSION_CONFIG_ENTRY)(
                options.it,
                c"session.intra_op.allow_spinning".as_ptr(),
                c"0".as_ptr(),
            ))?;
            let mut memory = Owned::none(table, RELEASE_MEMORY_INFO);
            table.told(table.function::<CreateMemory>(CREATE_CPU_MEMORY_INFO)(
                ARENA_ALLOCATOR,
                DEFAULT_MEMORY,
                &raw mut memory.it,
            ))?;
            let mut card_memory = None;
            if let On::Graphics(_) = on {
                let memory = card_memory.insert(Owned::none(table, RELEASE_MEMORY_INFO));
                table.told(table.function::<CreateNamedMemory>(CREATE_MEMORY_INFO)(
                    c"DML".as_ptr(),
                    DEVICE_ALLOCATOR,
                    0,
                    DEFAULT_MEMORY,
                    &raw mut memory.it,
                ))?;
            }
            Ok(Self {
                memory,
                card_memory,
                options,
                environment,
                table,
            })
        }
    }

    pub fn load(&self, file: &Path) -> io::Result<Model> {
        type CreateSession = unsafe extern "system" fn(
            *mut c_void,
            *const u16,
            *mut c_void,
            *mut *mut c_void,
        ) -> Status;
        let path: Vec<u16> = file.as_os_str().encode_wide().chain([0]).collect();
        let mut session = Owned::none(self.table, RELEASE_SESSION);
        // SAFETY: as in `open`; the path ends with a zero.
        unsafe {
            self.table
                .told(self.table.function::<CreateSession>(CREATE_SESSION)(
                    self.environment.it,
                    path.as_ptr(),
                    self.options.it,
                    &raw mut session.it,
                ))?;
        }
        Ok(Model { session })
    }

    /// For the models that give one thing, and that in floats.
    pub fn run(
        &self,
        model: &mut Model,
        inputs: &[(&CStr, Tensor<'_>)],
        output: &CStr,
    ) -> io::Result<Floats> {
        let out = self.run_for(model, inputs, &[output])?;
        self.floats(&out[0])
    }

    /// Gives as many as were asked for, in that order.
    pub fn run_for(
        &self,
        model: &mut Model,
        inputs: &[(&CStr, Tensor<'_>)],
        outputs: &[&CStr],
    ) -> io::Result<Vec<Value>> {
        type Run = unsafe extern "system" fn(
            *mut c_void,
            *const c_void,
            *const *const c_char,
            *const *const c_void,
            usize,
            *const *const c_char,
            usize,
            *mut *mut c_void,
        ) -> Status;
        let (_made, values) = self.values(inputs)?;
        let names: Vec<_> = inputs.iter().map(|(name, _)| name.as_ptr()).collect();
        let wanted: Vec<_> = outputs.iter().map(|name| name.as_ptr()).collect();
        let mut out = vec![ptr::null_mut(); outputs.len()];
        // SAFETY: as in `open`; names and values live through the call and
        // are as many as is said.
        let status = unsafe {
            self.table.function::<Run>(RUN)(
                model.session.it,
                ptr::null(),
                names.as_ptr(),
                values.as_ptr(),
                values.len(),
                wanted.as_ptr(),
                wanted.len(),
                out.as_mut_ptr(),
            )
        };
        let out = out.into_iter().map(|it| self.value(it)).collect();
        self.table.told(status).map(|()| out)
    }

    /// As `run_for`; only the first so many are to be read here, and the
    /// others stay on the card, for the next model.
    pub fn run_keeping(
        &self,
        model: &mut Model,
        inputs: &[(&CStr, Tensor<'_>)],
        outputs: &[&CStr],
        read: usize,
    ) -> io::Result<Vec<Value>> {
        type Create = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> Status;
        type Bind = unsafe extern "system" fn(*mut c_void, *const c_char, *const c_void) -> Status;
        type Run = unsafe extern "system" fn(*mut c_void, *const c_void, *const c_void) -> Status;
        type Allocator = unsafe extern "system" fn(*mut *mut c_void) -> Status;
        type Bound = unsafe extern "system" fn(
            *const c_void,
            *mut c_void,
            *mut *mut *mut c_void,
            *mut usize,
        ) -> Status;
        type Free = unsafe extern "system" fn(*mut c_void, *mut c_void) -> Status;
        let Some(card) = &self.card_memory else {
            return self.run_for(model, inputs, outputs);
        };
        let table = self.table;
        let (_made, values) = self.values(inputs)?;
        let mut binding = Owned::none(table, RELEASE_IO_BINDING);
        // SAFETY: as in `run_for`. The list of what came out is the
        // runtime's, and is given back once what it holds is ours.
        unsafe {
            table.told(table.function::<Create>(CREATE_IO_BINDING)(
                model.session.it,
                &raw mut binding.it,
            ))?;
            for ((name, _), value) in inputs.iter().zip(values) {
                let bind = table.function::<Bind>(BIND_INPUT);
                table.told(bind(binding.it, name.as_ptr(), value))?;
            }
            for (at, name) in outputs.iter().enumerate() {
                let memory = if at < read { &self.memory } else { card };
                let bind = table.function::<Bind>(BIND_OUTPUT_TO_DEVICE);
                table.told(bind(binding.it, name.as_ptr(), memory.it))?;
            }
            table.told(table.function::<Run>(RUN_WITH_BINDING)(
                model.session.it,
                ptr::null(),
                binding.it,
            ))?;
            let (mut allocator, mut list, mut count) = (ptr::null_mut(), ptr::null_mut(), 0);
            table.told(table.function::<Allocator>(GET_ALLOCATOR)(
                &raw mut allocator,
            ))?;
            table.told(table.function::<Bound>(GET_BOUND_OUTPUT_VALUES)(
                binding.it,
                allocator,
                &raw mut list,
                &raw mut count,
            ))?;
            let out = (0..count).map(|at| self.value(*list.add(at))).collect();
            table.told(table.function::<Free>(ALLOCATOR_FREE)(
                allocator,
                list.cast(),
            ))?;
            Ok(out)
        }
    }

    fn value(&self, it: *mut c_void) -> Value {
        Value(Owned {
            table: self.table,
            release: RELEASE_VALUE,
            it,
        })
    }

    /// Those that were made for this run, and all of them in their order.
    fn values(
        &self,
        inputs: &[(&CStr, Tensor<'_>)],
    ) -> io::Result<(Vec<Owned>, Vec<*const c_void>)> {
        let mut made = Vec::new();
        let mut values = Vec::new();
        for (_, tensor) in inputs {
            if let Tensor::Given(value) = tensor {
                values.push(value.0.it.cast_const());
            } else {
                let value = self.tensor(tensor)?;
                values.push(value.it.cast_const());
                made.push(value);
            }
        }
        Ok((made, values))
    }

    fn tensor(&self, tensor: &Tensor<'_>) -> io::Result<Owned> {
        type Create = unsafe extern "system" fn(
            *mut c_void,
            *const c_void,
            usize,
            *const i64,
            usize,
            c_int,
            *mut *mut c_void,
        ) -> Status;
        let (data, bytes, count, shape, kind) = match tensor {
            Tensor::Floats(data, shape) => (
                data.as_ptr().cast::<c_void>(),
                size_of_val(*data),
                data.len(),
                *shape,
                FLOAT,
            ),
            Tensor::Whole(data, shape) => (
                data.as_ptr().cast::<c_void>(),
                size_of_val(*data),
                data.len(),
                *shape,
                INT64,
            ),
            Tensor::Given(_) => return Err(io::ErrorKind::InvalidInput.into()),
        };
        if usize::try_from(shape.iter().product::<i64>()) != Ok(count) {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let mut value = Owned::none(self.table, RELEASE_VALUE);
        // SAFETY: as in `open`; the data is only read, and outlives the
        // value, which is gone when `run` returns.
        unsafe {
            self.table
                .told(self.table.function::<Create>(CREATE_TENSOR_WITH_DATA)(
                    self.memory.it,
                    data,
                    bytes,
                    shape.as_ptr(),
                    shape.len(),
                    kind,
                    &raw mut value.it,
                ))?;
        }
        Ok(value)
    }

    pub fn floats(&self, value: &Value) -> io::Result<Floats> {
        type Of = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> Status;
        type Kind = unsafe extern "system" fn(*mut c_void, *mut c_int) -> Status;
        type Count = unsafe extern "system" fn(*mut c_void, *mut usize) -> Status;
        type Dimensions = unsafe extern "system" fn(*mut c_void, *mut i64, usize) -> Status;
        let table = self.table;
        let mut about = Owned::none(table, RELEASE_TENSOR_TYPE_AND_SHAPE);
        let (mut kind, mut rank, mut data) = (0, 0, ptr::null_mut());
        // SAFETY: as in `open`. There are as many numbers as the shape says,
        // of the kind that is said.
        unsafe {
            table.told(table.function::<Of>(GET_TENSOR_TYPE_AND_SHAPE)(
                value.0.it,
                &raw mut about.it,
            ))?;
            table.told(table.function::<Kind>(GET_ELEMENT_TYPE)(
                about.it,
                &raw mut kind,
            ))?;
            table.told(table.function::<Count>(GET_DIMENSIONS_COUNT)(
                about.it,
                &raw mut rank,
            ))?;
            let mut shape = vec![0; rank];
            table.told(table.function::<Dimensions>(GET_DIMENSIONS)(
                about.it,
                shape.as_mut_ptr(),
                rank,
            ))?;
            table.told(table.function::<Of>(GET_TENSOR_MUTABLE_DATA)(
                value.0.it,
                &raw mut data,
            ))?;
            let count = usize::try_from(shape.iter().product::<i64>())
                .map_err(|_| io::ErrorKind::InvalidData)?;
            let data = match kind {
                _ if count == 0 => Vec::new(),
                FLOAT => std::slice::from_raw_parts(data.cast::<f32>(), count).to_vec(),
                FLOAT16 => std::slice::from_raw_parts(data.cast::<u16>(), count)
                    .iter()
                    .map(|half| whole(*half))
                    .collect(),
                _ => return Err(io::ErrorKind::InvalidData.into()),
            };
            Ok(Floats { data, shape })
        }
    }
}

/// A float of half the size as one of the whole.
fn whole(half: u16) -> f32 {
    let half = u32::from(half);
    let (sign, power, part) = ((half & 0x8000) << 16, half >> 10 & 0x1f, half & 0x3ff);
    match power {
        // Too small for a power of its own.
        0 => f32::from_bits(sign | (part as f32 / 16_777_216.0).to_bits()),
        0x1f => f32::from_bits(sign | 0xff << 23 | part << 13),
        _ => f32::from_bits(sign | (power + 112) << 23 | part << 13),
    }
}

#[cfg(test)]
mod tests {
    use super::whole;

    #[test]
    fn floats_of_half_the_size_are_read() {
        for (half, float) in [
            (0x0000, 0.0),
            (0x3c00, 1.0),
            (0xc000, -2.0),
            (0x3555, 0.333_251_95),
            (0x7bff, 65_504.0),
            (0x0001, 5.960_464_5e-8),
            (0xfc00, f32::NEG_INFINITY),
        ] {
            assert_eq!(whole(half), float, "{half:#x}");
        }
        assert!(whole(0x7e00).is_nan());
    }
}
