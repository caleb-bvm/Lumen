# PowerPoint test fixtures

Downloaded unchanged on 2026-09-14 from LibreOffice's public regression-test corpus. These are development fixtures, not user content or templates shipped in Lumen's application bundle. Preserve embedded attribution, including the SUSE copyright on the master-slide sample. For upstream licensing and notices, see the [LibreOffice repository](https://github.com/LibreOffice/core) and its [license notices](https://github.com/LibreOffice/core/blob/master/COPYING).

| File | Source | SHA-256 |
| --- | --- | --- |
| master-slides.pptx | [Upstream](https://github.com/LibreOffice/core/blob/master/sd/qa/unit/data/pptx/master-slides.pptx) | `cbc14cf6683c7aa3f5c4b83d70ef405b35c7ae02746e5abcc8bcbedfa235e726` |
| slide-section-test.pptx | [Upstream](https://github.com/LibreOffice/core/blob/master/sd/qa/unit/data/pptx/slide-section-test.pptx) | `aebee5a724a9b5b8020c41fe789df9b3805265f20bf9a87dd28d8b0ed556deb0` |

The branch URLs can change; the hashes identify the exact checked-in bytes used by these tests.

## PDF fixtures

`tests/helpers/pdfFixture.ts` generates original test pages in memory (colored backgrounds and sample labels). It supports portrait pages, page-count boundaries and a dummy PDF action to verify that the canvas-only importer never opens an interactive viewer. No church presentation or third-party content is included.
