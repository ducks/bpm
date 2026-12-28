FROM scratch
COPY bpm /bpm
COPY libc.so.6 ld.so /lib/
USER 65532:65532
ENTRYPOINT ["/bpm"]
