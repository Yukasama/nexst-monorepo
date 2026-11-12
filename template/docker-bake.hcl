variable "NODE_VERSION" {
  default = "26.8.1"
}

variable "NEXT_PUBLIC_HOST_URL" {
  default = null
}

variable "NEXT_PUBLIC_API_URL" {
  default = null
}
# @if auth

variable "NEXT_PUBLIC_GOOGLE_CLIENT_ID" {
  default = null
}
# @endif

group "default" {
  # @if worker
  targets = ["api", "worker", "web"]
  # @endif
  # @if !worker
  # targets = ["api", "web"]
  # @endif
}

target "docker-metadata-action" {
  tags = ["nexst:local"]
}

target "base" {
  dockerfile = "Dockerfile.base"
  args = {
    NODE_VERSION = NODE_VERSION
  }
}

target "_app" {
  inherits = ["docker-metadata-action"]
  contexts = {
    toolchain = "target:base"
  }
  platforms = ["linux/arm64"]
}

target "api" {
  inherits   = ["_app"]
  dockerfile = "apps/api/Dockerfile"
  target     = "runtime"
  args = {
    NODE_VERSION = NODE_VERSION
  }
}

target "api-migrate" {
  inherits   = ["_app"]
  dockerfile = "apps/api/Dockerfile"
  target     = "migrator"
  args = {
    NODE_VERSION = NODE_VERSION
  }
}
# @if worker

target "worker" {
  inherits   = ["_app"]
  dockerfile = "apps/worker/Dockerfile"
  args = {
    NODE_VERSION = NODE_VERSION
  }
}
# @endif

target "web" {
  inherits   = ["_app"]
  dockerfile = "apps/web/Dockerfile"
  args = {
    NODE_VERSION         = NODE_VERSION
    NEXT_PUBLIC_HOST_URL = NEXT_PUBLIC_HOST_URL
    NEXT_PUBLIC_API_URL  = NEXT_PUBLIC_API_URL
    # @if auth
    NEXT_PUBLIC_GOOGLE_CLIENT_ID = NEXT_PUBLIC_GOOGLE_CLIENT_ID
    # @endif
  }
}
