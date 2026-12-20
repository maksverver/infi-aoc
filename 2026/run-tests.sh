#!/bin/sh

PYTHON=${PYTHON:-python3}

set -ex
${PYTHON} solve.py sample.txt | diff sample-answers.txt -
${PYTHON} solve.py input.txt | diff input-answers.txt -
${PYTHON} solve-complex.py sample.txt | diff sample-answers.txt -
${PYTHON} solve-complex.py input.txt | diff input-answers.txt -
set +x
echo "All passed"
exit 0
