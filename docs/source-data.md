# 原始影像与实验对应表

完整教学包里，`data/图像处理` 和 `data/Cross-section` 收录了两处原始目录。下表的路径相对于项目内的 `data`。早期源码包可用 `--data` 指定已解压资料的上级目录；开发目录旁已有这两处资料时，练习脚本也会自动读取。请先按 [第 00 章](../lessons/00_start/README.md) 准备环境。

在项目根目录运行任意一项。每项的输出都位于 `outputs/real/<任务名>/`。

| 任务名 | 结果 | 额外依赖 |
| --- | --- | --- |
| `look` | 一张图集，比较三个原始图像目录的样例 | 基础环境 |
| `pairs` | 对照横切、纵切的同名 BMP 与 PNG，检查缩放后的尺寸与结构 | 基础环境 |
| `texture` | 200 张 ROI 的特征 CSV 和分布图 | 基础环境 |
| `views` | 横切面与纵切面对照图 | 基础环境 |
| `segmentation` | 原图标注叠图和同一图拟合演示，`--sample 1` 可改到 20 | [第 03 章 CPU 版 PyTorch](../lessons/03_view_cnn/README.md) |
| `detection` | 参考框、预测框对照图与逐图错误统计 | 基础环境 |
| `video` | 原尺寸与半尺寸的视频输出、逐帧计时表 | [第 06 章 OpenCV](../lessons/06_video/README.md) |

~~~powershell
& .\.venv\Scripts\python.exe tools/practice_real_data.py look
Invoke-Item outputs/real/look/gallery.png
~~~

| 想练习什么 | 原始目录与数量 | 怎样用 |
| --- | --- | --- |
| 甲状腺 ROI 纹理 | `图像处理/S0` 与 `图像处理/S1`，各 100 张 PNG | 原课程 Notebook 将 S0 标为正常 ROI，S1 标为弥漫性病变 ROI。适合观察纹理、复做 [第 02 章](../lessons/01_texture_svm/README.md) 的特征提取。将图像灰度归一化到 0–1 后再用该章的 GLCM 函数 |
| 横切面与纵切面分类 | `图像处理/all/val` 500 张、`图像处理/all/test` 2,500 张，各有同样数量的 cross 和 longi。train 当前为空 | 可先比较两类切面的画面。要运行 [第 03 章](../lessons/03_view_cnn/README.md) 的真实数据训练，按可信的患者或采集序列编号整理 CSV，明确划分单位并补齐训练集 |
| 纵切面区域分割 | `图像处理/longi/longi/image` 有 20 张 JPG，与 `json` 中 20 份 Labelme 标注同名配对 | 按 [第 04 章](../lessons/04_unet/README.md) 读取多边形，指定 `--polygon-label longi`。原有 `label` 下的 PNG 需检查像素编码，抽查中存在多个灰度值 |
| CCA 外接框 | `图像处理/cross/cross/train` 与 `train_label` 有 100 对；`val` 与 `val_label` 有 10 对 | [第 05 章](../lessons/05_detection/README.md) 可直接读 TXT 并画回原图，先确认框的位置，再比较检测结果 |
| 浏览影像 | `Cross-section` 有 100 张 JPG、BMP、PNG 或 TIFF | 可浏览形态。该目录中未发现与图片配套的逐图标注文件 |
| 视频文件读写 | `图像处理/cross/cross/results/video_detection.avi` | 可用 [第 06 章](../lessons/06_video/README.md) 的外部视频入口核对读取、输出和耗时。该文件位于旧实验的结果目录 |

如需直接将参考框画回原图，可在完整教学包的项目根目录运行下列命令。

~~~powershell
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py --images "data/图像处理/cross/cross/val" --labels "data/图像处理/cross/cross/val_label" --label CCA --preview-only --output outputs/cca_reference
Invoke-Item outputs/cca_reference/reference.png
~~~

若资料放在其他位置，替换命令里的两个目录参数即可。用于训练和评估时，请同时检查完全重复的文件、同一患者的多帧图像及缩放或重新编码产生的副本。项目代码和讲义的许可见 [首页](../README.md)，原始资料的来源和可再分发范围应以其来源记录为准。

## 结课项目：用 200 张 ROI 做一次对照实验

完成纹理练习后，按 [第 07 章](../lessons/07_project/README.md) 比较两组输入特征。纹理练习记录原目录的 200 张图，结课项目在分折前去掉 1 张灰度像素完全相同的副本，因此结果表有 199 行样本。

## 进阶读图：同一文件名的两种图像

运行下面的练习。横切数据在 `图像处理/cross` 下有 697 对同名 BMP 和 PNG，纵切数据在 `图像处理/longitudinal` 与 `图像处理/longi` 之间有 694 对。每列上下对读，打开同目录的 `samples.csv` 找到原图并核对宽高。选一处清晰边缘，观察它在两种尺寸下是否保持原有形状。配对依据是文件名，患者与检查序列还需来源记录确认。

~~~powershell
& .\.venv\Scripts\python.exe tools/practice_real_data.py pairs
Invoke-Item outputs/real/pairs/pairs.png
~~~

## 一个可以自己验证的数据泄漏例子

目标检测资料 `图像处理/cross/cross/test` 中的 10 张 PNG，在同一层级的 `train` 中都能找到字节完全相同的副本。若把这个 test 用作独立测试，模型可能在训练时已经看过每张测试图。可以在完整包根目录运行下面的命令，预期输出 **10**。

~~~powershell
$folder = "data/图像处理/cross/cross"
$trainHashes = (Get-FileHash "$folder/train/*.png").Hash
@(Get-FileHash "$folder/test/*.png" | Where-Object { $_.Hash -in $trainHashes }).Count
~~~

课程检测练习读取 `val` 的 10 对图像和参考框，供逐图核对定位误差。分割练习报告同一张训练图的拟合成绩。要报告独立测试成绩，应先按患者或采集序列分组，再检查跨组副本。
