fn main() {
    #[cfg(target_os = "macos")]
    {
        cc::Build::new()
            .file("src/ocr.m")
            .flag("-fobjc-arc")
            .compile("ocr");
        println!("cargo:rustc-link-lib=framework=Vision");
        println!("cargo:rustc-link-lib=framework=AppKit");
        println!("cargo:rustc-link-lib=framework=CoreImage");
    }
    tauri_build::build()
}
