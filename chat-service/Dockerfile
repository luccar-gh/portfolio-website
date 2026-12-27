# syntax=docker/dockerfile:1
# Image for Google Cloud Run. Build context is this folder:
#   gcloud run deploy luccar-chat --source .      (Cloud Build builds it)
#   docker build -t luccar-chat .                 (local, if Docker is installed)

FROM rust:1.100.1-slim-bookworm AS build
WORKDIR /src

# Dependencies first, in their own layer, so a code change does not rebuild them.
COPY Cargo.toml Cargo.lock ./
RUN mkdir src \
 && echo 'fn main() {}' > src/main.rs \
 && touch src/lib.rs \
 && cargo build --release --locked \
 && rm -rf src

COPY src ./src
COPY context ./context
# COPY keeps old timestamps; touch so cargo rebuilds the crate itself.
RUN touch src/main.rs src/lib.rs \
 && cargo build --release --locked --bin chat-service

# glibc and CA certificates, no shell, runs as an unprivileged user.
FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /src/target/release/chat-service /chat-service
ENV PORT=8080 RUST_LOG=info
EXPOSE 8080
ENTRYPOINT ["/chat-service"]
