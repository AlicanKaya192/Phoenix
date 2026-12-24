//! The part of Windows that runs models: ONNX Runtime, by the table of its
//! functions, whose order never changes.
#![allow(unsafe_code)]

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
const SET_INTRA_OP_NUM_THREADS: usize = 24;
const CREATE_TENSOR_WITH_DATA: usize = 49;
const GET_TENSOR_MUTABLE_DATA: usize = 51;
const GET_DIMENSIONS_COUNT: usize = 61;
const GET_DIMENSIONS: usize = 62;
const GET_TENSOR_TYPE_AND_SHAPE: usize = 65;
const CREATE_CPU_MEMORY_INFO: usize = 69;
const RELEASE_ENV: usize = 92;
const RELEASE_STATUS: usize = 93;
const RELEASE_MEMORY_INFO: usize = 94;
const RELEASE_SESSION: usize = 95;
const RELEASE_VALUE: usize = 96;
const RELEASE_TENSOR_TYPE_AND_SHAPE: usize = 99;
const RELEASE_SESSION_OPTIONS: usize = 100;
const ADD_SESSION_CONFIG_ENTRY: usize = 130;

const LOGS_ERRORS: c_int = 3;
const ARENA_ALLOCATOR: c_int = 1;
const DEFAULT_MEMORY: c_int = 0;
const FLOAT: c_int = 1;
const INT64: c_int = 7;

type Status = *mut c_void;
type Release = unsafe extern "system" fn(*mut c_void);
type Make = unsafe extern "system" fn(*mut *mut c_void) -> Status;

/// What goes into a model.
pub enum Tensor<'a> {
    Floats(&'a [f32], &'a [i64]),
    Whole(&'a [i64], &'a [i64]),
}

/// What comes out of one.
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

impl Runtime {
    /// `NotFound` where Windows does not have that part.
    pub fn open(threads: usize) -> io::Result<Self> {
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
            Ok(Self {
                memory,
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

    pub fn run(
        &self,
        model: &mut Model,
        inputs: &[(&CStr, Tensor<'_>)],
        output: &CStr,
    ) -> io::Result<Floats> {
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
        let tensors = inputs
            .iter()
            .map(|(_, tensor)| self.tensor(tensor))
            .collect::<io::Result<Vec<_>>>()?;
        let names: Vec<_> = inputs.iter().map(|(name, _)| name.as_ptr()).collect();
        let values: Vec<_> = tensors.iter().map(|it| it.it.cast_const()).collect();
        let wanted = output.as_ptr();
        let mut out = Owned::none(self.table, RELEASE_VALUE);
        // SAFETY: as in `open`; names and values live through the call and
        // are as many as is said.
        unsafe {
            self.table.told(self.table.function::<Run>(RUN)(
                model.session.it,
                ptr::null(),
                names.as_ptr(),
                values.as_ptr(),
                values.len(),
                &raw const wanted,
                1,
                &raw mut out.it,
            ))?;
        }
        self.floats(&out)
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

    fn floats(&self, value: &Owned) -> io::Result<Floats> {
        type Of = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> Status;
        type Count = unsafe extern "system" fn(*mut c_void, *mut usize) -> Status;
        type Dimensions = unsafe extern "system" fn(*mut c_void, *mut i64, usize) -> Status;
        let table = self.table;
        let mut about = Owned::none(table, RELEASE_TENSOR_TYPE_AND_SHAPE);
        let (mut rank, mut data) = (0, ptr::null_mut());
        // SAFETY: as in `open`. The models that are run here give floats, as
        // many as the shape says.
        unsafe {
            table.told(table.function::<Of>(GET_TENSOR_TYPE_AND_SHAPE)(
                value.it,
                &raw mut about.it,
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
                value.it,
                &raw mut data,
            ))?;
            let count = usize::try_from(shape.iter().product::<i64>())
                .map_err(|_| io::ErrorKind::InvalidData)?;
            let data = if count == 0 {
                Vec::new()
            } else {
                std::slice::from_raw_parts(data.cast::<f32>(), count).to_vec()
            };
            Ok(Floats { data, shape })
        }
    }
}
