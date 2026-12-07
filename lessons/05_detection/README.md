# 05 · 从分割轮廓到目标框

试着给暗椭圆画一个刚好包住它的矩形。四角会含有背景，矩形仍可能正确。这里比的是框的位置，不能沿用逐像素的对错标准。 [回看先导练习](../../docs/imaging-basics.md#b--图上的一个点在电脑里是什么)

**先准备**　完成[第 00 章](../00_start/README.md)的基础安装。在项目根目录打开 PowerShell。无需安装 PyTorch。

**完成标志**　对照 `counts.csv` 和 `boxes.csv`，解释为什么同一处定位偏差会同时增加误检和漏检。

[零基础实验](#零基础实验) · [真实影像练习](#真实影像练习) · [科研进阶](#科研进阶)

## 零基础实验

第 04 章关心哪些像素属于目标。这一章关心一张图里有几个目标、每个目标在哪里。默认实验用 24 张合成灰度图演示暗区检测，无需下载权重。读完应能指出下面哪一框应计入误检，并解释原因。

![左图为参考框，右图显示两个命中的椭圆和一个误检的矩形干扰物](../../docs/detection-preview.png)

## 第一步 · 只看标注

先按[第 00 章](../00_start/README.md)准备环境，在项目根目录运行：

~~~powershell
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py --preview-only --sample case-05
Invoke-Item outputs/boxes/reference.png
~~~

左图是输入，右图是参考框。两个椭圆是本次的目标，顶部矩形是刻意加入的干扰物。坐标按左上、右下排列为 `x1,y1,x2,y2`，x 向右、y 向下。程序把坐标当作连续像素边界，宽为 x2−x1。将分割掩膜转为同一约定的框时，取最小列、最小行、最大列加一、最大行加一。多个分离目标要分别取框。

## 第二步 · 运行检测，对照预测框

~~~powershell
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py
Invoke-Item outputs/boxes/review.png
~~~

这里的基线是一个可直接检查的图像处理算法。它先用大范围高斯平滑估计局部背景，再减去小范围平滑后的灰度。越暗且与周围反差越大的区域，响应越高。保留响应达到 20 的像素，把相连像素合并，对面积至少 40 像素的区域取外接框。这样的规则容易把其他暗结构也圈进来，正好用来练习排查误检。

程序按区域平均响应从高到低处理预测框。每个预测框与尚未占用的参考框计算 IoU（交集面积除以并集面积），取最大者。IoU 达到 0.5 就记一次命中（TP）；剩下的预测框为误检（FP），剩下的参考框为漏检（FN）。两个预测框覆盖同一个目标，最多能算一个命中。

| 输出 | 读法 |
| --- | --- |
| review.png | 左图核对参考，右图绿色为命中预测框、橙色为误检预测框、蓝色为漏检参考框。默认优先选有多种结果的图，也可用 --sample 指定 |
| counts.csv | 每张图一行。核对 TP+FN 等于参考框数量，TP+FP 等于预测框数量 |
| boxes.csv | 按图名查看每个预测框或漏检参考框的四个坐标。预测框另附平均灰度响应和匹配时最佳可用 IoU，灰度响应的单位是灰度级 |

默认种子 42 的 24 张合成图中含无目标、单目标和双目标样本，共 24 个参考框。程序命中 23 个、误检 6 个、漏检 1 个。**精确率**为 23/(23+6) ≈ 0.793，回答“报出来的框里有多少是对的”；**召回率**为 23/(23+1) ≈ 0.958，回答“应找到的目标找出了多少”。分母为零时显示 N/A。

## 第三步 · 只改变一个阈值

~~~powershell
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py --contrast 28 --sample case-02 --output outputs/boxes28
Invoke-Item outputs/boxes28/review.png
~~~

样本与评估用的 IoU 门槛保持一致，只收紧产生候选区域的灰度差阈值。默认环境实测 TP、FP、FN 从 **23、6、1** 变为 **21、7、3**。对照 case-02：其中一个目标仍有预测框，但框缩到了目标内部，IoU 只剩 **0.340**。这一个过小的预测框计为 FP，对应的参考框计为 FN。可以在 boxes.csv 中用坐标复核。

## 真实影像练习

**仅完整包选做。** 用基础环境检查验证集的 10 张 CCA 标注图，先看参考框。

~~~powershell
& .\.venv\Scripts\python.exe tools/practice_real_data.py detection
Invoke-Item outputs/real/detection/reference.png
~~~

再打开同目录的 `review.png` 和 `counts.csv`，挑一行核对参考数与 TP + FN。原资料中 test 的 10 张图均能在 train 找到字节相同的副本，所以本练习使用 val。这里的结果只用于查错。

## 科研进阶

把候选阈值固定在 20，运行下面的对照。在 `boxes.csv` 中按图名和坐标核对预测框，再去 `counts.csv` 找出命中数下降的图。

~~~powershell
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py --iou 0.7 --output outputs/boxes_iou70
~~~

**合上讲义想一想。** 一个预测框只对应一个参考框，IoU 为 0.62。把匹配门槛从 0.5 提到 0.7 后，三个计数怎样变化？

<details><summary>展开核对思路</summary><p>原先算一次命中。现在预测框算一次误检，未匹配的参考框算一次漏检。框的坐标没变，变化的是合格标准。</p></details>

## 第四步 · 换成自己的标注

准备一个单帧 8 位图像目录和一个同名 TXT 标注目录。比如 `images/sample01.png` 对应 `labels/sample01.txt`。脚本读取 KITTI 风格标注的第 1 列类别、第 5～8 列像素框，按空白分隔。一行一个目标。已核实的无目标图像配同名空 TXT；缺少文件会报错。示例行如下：

~~~text
CCA 0 0 0 10 12 35 42 0 0 0 0 0 0 0
~~~

以本地类别 CCA 为例，替换路径后先画框，再检测。只评估指定类别。其他类别的标注会跳过，预测落在这些结构上也可能计入误检。

~~~powershell
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py --images "D:\cases\images" --labels "D:\cases\labels" --label CCA --preview-only --output outputs/my_boxes
& .\.venv\Scripts\python.exe lessons/05_detection/detect.py --images "D:\cases\images" --labels "D:\cases\labels" --label CCA --output outputs/my_boxes
~~~

如需关注某张图，在命令末加 `--sample sample01.png`，程序仍统计整个目录，只切换示例图。真实数据上应先用开发集选择检测参数，再固定参数评估独立测试集。

| 现象 | 检查与处理 | 验证 |
| --- | --- | --- |
| 选中的参考框总数为 0 | 对照 TXT 第一列和 --label 的大小写，检查是否确实全为无目标图 | 用已知含目标的样本运行预览 |
| 提示越界，或框整体错位 | 核对标注对应的原图尺寸；确认标注是像素角点。YOLO 的归一化中心与宽高需先换算 | 在原始分辨率上画回框，逐一核对左右、上下边界 |
| 同张图有大量橙框 | 看它们是零碎噪点还是大小接近目标的暗结构。前者可试调最小面积，后者提示灰度规则区分能力有限 | 一次改一个参数，同时查看 FP 和 FN |
| 判为漏检，肉眼却看到了框 | 查看该预测的 IoU，再看同一参考是否已被另一预测占用 | 在单图上对照四个角点和逐框表 |

下一步进入 [06 · 视频处理与耗时分析](../06_video/README.md)，复用本章检测器，比较整段视频的速度与逐帧检测质量。
