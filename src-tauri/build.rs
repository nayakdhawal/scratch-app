fn main() {
    #[cfg(target_os = "macos")]
    {
        cc::Build::new()
            .file("src/ocr.m")
            .flag("-fobjc-arc")
            .flag("-mmacosx-version-min=11.0")
            .compile("ocr");
        println!("cargo:rustc-link-lib=framework=Vision");
        println!("cargo:rustc-link-lib=framework=AppKit");
        println!("cargo:rustc-link-lib=framework=CoreImage");
    }
    tauri_build::build()
}
