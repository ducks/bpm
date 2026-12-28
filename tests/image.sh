set -eu
mkdir -p build/image
install -m755 build/release/bpm build/image/
loader=$(patchelf --print-interpreter build/release/bpm)
install -m755 "$loader" build/image/ld.so
install -m755 "$(dirname "$loader")/libc.so.6" build/image/
patchelf --set-interpreter /lib/ld.so --set-rpath /lib build/image/bpm
