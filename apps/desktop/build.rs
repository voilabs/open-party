//! Puts the web app's two dictionaries and the drawn icons into the program, so both apps always say the same.
use std::{env, fmt::Write as _, fs, path::Path};

fn main() {
    let out = env::var("OUT_DIR").unwrap(); let out = Path::new(&out);
    for l in ["en", "tr"] {
        let from = format!("../web/src/i18n/{l}.ts"); println!("cargo:rerun-if-changed={from}");
        let text = fs::read_to_string(&from).unwrap_or_else(|e| panic!("{from}: {e}"));
        // One text per line: 'key': 'text',
        let mut list = String::new(); let mut n = 0;
        for line in text.lines().map(str::trim) {
            let Some((k, rest)) = quoted(line) else { continue };
            let Some((v, _)) = rest.trim_start().strip_prefix(':').and_then(|r| quoted(r.trim_start())) else { continue };
            assert!(!k.contains(['\u{1}', '\u{2}']) && !v.contains(['\u{1}', '\u{2}']));
            let _ = write!(list, "{k}\u{1}{v}\u{2}"); n += 1;
        }
        assert!(n > 500, "{from}: only {n} texts were understood");
        fs::write(out.join(format!("{l}.txt")), list).unwrap();
    }
    println!("cargo:rerun-if-changed=assets/icons");
    let mut arms = String::from("pub fn icon(name: &str) -> Option<&'static [u8]> { Some(match name {\n");
    let mut names: Vec<_> = fs::read_dir("assets/icons").unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).filter(|n| n.ends_with(".svg")).collect(); names.sort();
    let here = env::var("CARGO_MANIFEST_DIR").unwrap();
    for n in &names { let _ = writeln!(arms, "{:?} => include_bytes!({:?}),", n.trim_end_matches(".svg"), format!("{here}/assets/icons/{n}")); }
    arms.push_str("_ => return None }) }\n");
    fs::write(out.join("icons.rs"), arms).unwrap();
    #[cfg(windows)] about(out, &here);
}

/// The icon and the words Windows shows for the program: in Explorer, on the taskbar and in the Task Manager. GPUI looks for icon 1.
#[cfg(windows)]
fn about(out: &Path, here: &str) {
    println!("cargo:rerun-if-changed=assets/app/icon.ico");
    let v = env::var("CARGO_PKG_VERSION").unwrap(); let n = format!("{},0", v.replace('.', ",")); let icon = format!("{here}/assets/app/icon.ico").replace('\\', "/");
    fs::write(out.join("about.rc"), format!("#pragma code_page(65001)\n1 ICON \"{icon}\"\n1 VERSIONINFO\nFILEVERSION {n}\nPRODUCTVERSION {n}\nFILETYPE 1\nBEGIN\n BLOCK \"StringFileInfo\"\n BEGIN\n  BLOCK \"040904B0\"\n  BEGIN\n   VALUE \"FileDescription\", \"Open Party\"\n   VALUE \"ProductName\", \"Open Party\"\n   VALUE \"OriginalFilename\", \"openparty.exe\"\n   VALUE \"FileVersion\", \"{v}\"\n   VALUE \"ProductVersion\", \"{v}\"\n  END\n END\n BLOCK \"VarFileInfo\"\n BEGIN\n  VALUE \"Translation\", 0x409, 1200\n END\nEND\n")).unwrap();
    embed_resource::compile(out.join("about.rc"), embed_resource::NONE).manifest_optional().unwrap();
}

/// A JavaScript text at the start of the line, and what follows it.
fn quoted(s: &str) -> Option<(String, &str)> {
    let q = s.chars().next().filter(|c| matches!(c, '\'' | '"' | '`'))?; let mut out = String::new(); let mut it = s.char_indices().skip(1);
    while let Some((i, c)) = it.next() {
        if c == q { return Some((out, &s[i + 1..])) }
        if c != '\\' { out.push(c); continue }
        match it.next()?.1 {
            'n' => out.push('\n'), 't' => out.push('\t'), 'r' => {}
            'u' => {
                let mut hex = String::new(); let (_, first) = it.next()?;
                if first == '{' { for (_, c) in it.by_ref() { if c == '}' { break } hex.push(c) } } else { hex.push(first); for _ in 0..3 { hex.push(it.next()?.1) } }
                out.push(char::from_u32(u32::from_str_radix(&hex, 16).ok()?).unwrap_or('\u{fffd}'));
            }
            c => out.push(c),
        }
    }
    None
}
