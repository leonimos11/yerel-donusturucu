# Üçüncü taraf lisansları

| Bileşen | Lisans |
| --- | --- |
| React, React DOM, Scheduler | MIT |
| Lucide React | ISC ve Feather’dan gelen simgeler için MIT |
| Tauri (API, CLI, Rust çekirdeği ve tauri-build) | Apache-2.0 veya MIT |
| Tauri Dialog ve File System eklentileri | Apache-2.0 veya MIT |
| Vite ve @vitejs/plugin-react | MIT |
| TypeScript | Apache-2.0 |
| @types/node, @types/react, @types/react-dom | MIT |

Web ve masaüstü çalışma zamanı bağımlılıklarının lisans metinleri `public/licenses/` dizininde bulunur. Vite bu dizini web çıktısına kopyalar ve Tauri masaüstü paketine kaynak olarak ekler. Yerel paketlere ilgili Rust bağımlılıklarının lisans bildirimleri de eklenir. Bağımlılık sürümleri `package-lock.json` ve `src-tauri/Cargo.lock` dosyalarında kayıtlıdır.
