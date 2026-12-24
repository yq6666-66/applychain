# 原始 Git 历史和上传验证

上传日期：2026-12-24；私有仓库，未创建 Release/tag。

| 本地原始提交 | 文件树 SHA-1 | 远程重建提交 |
|---|---|---|
| 871437b4925cf65a7e570ad54b3387ce3a62c04a | b9d3b3cd087bc35414c97da3000c1644cca2f6f8 | eeccc996a65989d82d325922ace6c69fe942d015 |
| 3c64a30549bb0bac538368eb8f19f330937e1d1e | 290ec519d8a5b0ce1236d63227325e08d06ab22d | 1d8932ff01586d53763856f7e22d896dedee3878 |

由于远程采用 GitHub API 逐对象校验导入、初始提交及作者元数据不同，远程 commit SHA 与本地不同，两个文件树 SHA 完全相同。原始完整 Git 历史保存在 [ApplyChain-local.bundle](ApplyChain-local.bundle)，用 `git clone ApplyChain-local.bundle ApplyChain-original` 恢复。

文件校验：
- docs/demo/demo.mp4: SHA-256 `3a94dd5a3911af706e3b90f635e2fa576db12aff938e8079179f0778688984e1`; Git blob `49088fdc7cdc1341bb59a87790fbf1d54867cc3a`; 2080201 bytes
- docs/archive/ApplyChain-local.bundle: SHA-256 `6b76091d7760fa5ed1062d08664cf493a893acdadf9ed3dd5334514b83f86b77`; Git blob `4d565d9acb28b3d6efb420e714378403facfd964`; 2792444 bytes
