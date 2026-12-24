#!/bin/sh

concurrently --names TYPECHECK,LINT,FORMAT,TEST_unit,TEST_api,TEST_integration \
    --prefix-colors auto \
    "npm:tsc" \
    "npm:lint" \
    "npm:format" \
    "npm:test:unit" \
    "npm:test:api" \
    "npm:test:integration"
