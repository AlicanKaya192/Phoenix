//! Builds the parts of whisper.cpp that turn speech into text on the
//! processor. Always with optimisation: without it one sentence takes
//! minutes.

use std::env;
use std::path::Path;

const C: &[&str] = &[
    "ggml/src/ggml.c",
    "ggml/src/ggml-alloc.c",
    "ggml/src/ggml-quants.c",
    "ggml/src/ggml-cpu/ggml-cpu.c",
    "ggml/src/ggml-cpu/quants.c",
    "ggml/src/ggml-cpu/arch/x86/quants.c",
];
const CPP: &[&str] = &[
    "src/whisper.cpp",
    "ggml/src/ggml.cpp",
    "ggml/src/ggml-backend.cpp",
    "ggml/src/ggml-backend-reg.cpp",
    "ggml/src/ggml-threading.cpp",
    "ggml/src/gguf.cpp",
    "ggml/src/ggml-cpu/ggml-cpu.cpp",
    "ggml/src/ggml-cpu/binary-ops.cpp",
    "ggml/src/ggml-cpu/ops.cpp",
    "ggml/src/ggml-cpu/repack.cpp",
    "ggml/src/ggml-cpu/traits.cpp",
    "ggml/src/ggml-cpu/unary-ops.cpp",
    "ggml/src/ggml-cpu/vec.cpp",
    "ggml/src/ggml-cpu/arch/x86/repack.cpp",
    "ggml/src/ggml-cpu/llamafile/sgemm.cpp",
];

fn main() {
    println!("cargo:rerun-if-changed=whisper.cpp");
    println!("cargo:rerun-if-changed=src/shim.cpp");
    println!("cargo:rustc-check-cfg=cfg(hears)");
    let target = |what: &str| env::var(format!("CARGO_CFG_TARGET_{what}")).unwrap_or_default();
    // The microphone is only taken there yet.
    if target("OS") != "windows" || target("ARCH") != "x86_64" || target("ENV") != "msvc" {
        return;
    }
    println!("cargo:rustc-cfg=hears");
    let root = Path::new("whisper.cpp");
    let settings = |build: &mut cc::Build| {
        build
            .includes(
                ["include", "ggml/include", "ggml/src", "ggml/src/ggml-cpu"]
                    .map(|folder| root.join(folder)),
            )
            .opt_level(3)
            .debug(false)
            .warnings(false)
            // Every processor since 2013 has these; `Ear::open` looks.
            .flag("/arch:AVX2")
            .flag("/utf-8")
            .define("NDEBUG", None)
            .define("_CRT_SECURE_NO_WARNINGS", None)
            .define("NOMINMAX", None)
            .define("GGML_USE_CPU", None)
            .define("GGML_USE_CPU_REPACK", None)
            .define("GGML_USE_LLAMAFILE", None)
            .define("GGML_VERSION", "\"0.9.5\"")
            .define("GGML_COMMIT", "\"unknown\"")
            .define("WHISPER_VERSION", "\"1.8.3\"");
    };
    let mut c = cc::Build::new();
    settings(&mut c);
    c.std("c11").files(C.iter().map(|file| root.join(file)));
    c.compile("phoenix_ear_c");
    let mut cpp = cc::Build::new();
    settings(&mut cpp);
    cpp.cpp(true).std("c++17").flag("/EHsc");
    cpp.files(CPP.iter().map(|file| root.join(file)));
    cpp.file("src/shim.cpp");
    cpp.compile("phoenix_ear_cpp");
    println!("cargo:rustc-link-lib=advapi32");
}
