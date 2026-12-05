# 03 · 用 CNN 学习超声切面分类流程

**先准备**　先完成[基础安装](../00_start/README.md)。本章第一行安装 CPU 版 PyTorch，已装好可跳过该行。

**完成标志**　用 `predictions.csv` 重算测试集答对的张数，找出一张误判并说出真实标签与预测标签。

[零基础实验](#零基础实验) · [真实影像练习](#真实影像练习) · [科研进阶](#科研进阶)

## 零基础实验

给模型一张灰度图，让它输出一个切面标签，再找出模型看错的图。默认练习用程序生成的两类形状近似横切与纵切的几何差异。真实超声切面需要按采集和标注信息判断。本章另提供读取自有标注图像的入口。

![测试集混淆矩阵和两个类别的误判样例](../../docs/view-cnn-preview.png)

## 跑出第一份报告

从[第 00 章](../00_start/README.md)完成环境准备。在项目根目录打开 PowerShell，给同一个环境安装本章使用的 CPU 版 PyTorch。验收环境为 Windows、Python 3.11 和 PyTorch 2.12.0+cpu。

~~~powershell
& .\.venv\Scripts\python.exe -m pip install torch==2.12.0 --index-url https://download.pytorch.org/whl/cpu
& .\.venv\Scripts\python.exe lessons/03_view_cnn/train.py
Invoke-Item outputs/view_cnn/review.png
~~~

第一行只需安装一次。默认实验生成 60 个独立的合成分组，每组含两类图像各三帧。40 组用于训练，10 组用于选模型，最后 10 组用于测试。因此，终端应显示 train=240、val=60、test=60。

## 训练过程中发生了什么

| 步骤 | 程序在做什么 | 怎样核对 |
| --- | --- | --- |
| 准备输入 | 外部图像转为灰度，保持长宽比缩放并补边至 48×48，灰度除以 255 | 报告展示模型实际看到的输入，检查边缘、文字和形状 |
| 学习参数 | 两层卷积从图像学习局部特征，池化缩小特征图，线性层输出两个类别分数。每批样本用交叉熵计算损失，再更新参数 | 每轮结束会打印验证集中答对的张数 |
| 选定模型 | 保留验证集正确数最高的轮次，并在并列时取首次达到的轮次 | 查看 Selected epoch，再回看该轮的验证记录 |
| 最后测试 | 用选定权重对单独留出的测试组预测一次 | 混淆矩阵总数应等于测试图像数，逐图结果保存在同目录的 predictions.csv |

**读一次实际结果。** 在上述环境、默认种子 42 下，选中第 20 轮。矩阵的行表示真实类别，列表示预测类别。30 张模拟横切图中有 4 张被判为纵切，30 张模拟纵切图中有 2 张被判为横切，共答对 54/60。报告优先显示每类的第一张误判；某类全部正确时则显示该类第一张图。

**改一次。** 给命令加上 `--epochs 3 --output outputs/view_cnn_3epochs`。样本、划分和初始参数均保持一致，只有允许训练的轮数发生变化。比较两张混淆矩阵，找出哪一行的变化更大。把结论限定在这组合成样本上。

## 真实影像练习

**仅完整包选做。** 只读图时用基础依赖即可。运行后，分别在两行中找出结构走向、文字与边框。

~~~powershell
& .\.venv\Scripts\python.exe tools/practice_real_data.py views
Invoke-Item outputs/real/views/views.png
~~~

原资料的验证集有 500 张图、测试集有 2,500 张，训练目录为空，患者与序列分组待核实。这里生成的是对照图集。别把这些图当作上面 CNN 的训练来源。

## 科研进阶

分组能防止相邻帧分散到训练和测试两边。把一组看成一次拍摄，连续拍下的帧往往很像。先在纸上为 3 次拍摄各写 2 个帧号，试着按帧随机分，再按拍摄分。圈出第一种分法里两边都见过的拍摄编号。

**合上讲义想一想。** 同一患者上午和下午各拍一段，按视频分组后，可以直接声称测的是新患者表现吗？

<details><summary>展开核对思路</summary><p>还不能。两段视频可能分到不同子集。若目标是评估新患者，两段都应归入同一患者组，再按患者分配。</p></details>

## 换成自己的横切面与纵切面

准备一个 UTF-8 CSV，表头为 `path,label,group,split`。下面展示字段写法，每行对应一张实际存在的图片。路径相对于 CSV 所在目录。每个子集都要覆盖两种标签。

~~~csv
path,label,group,split
images/a01.png,cross,P001,train
images/a02.png,longi,P001,train
images/b01.png,cross,P002,val
images/b02.png,longi,P002,val
images/c01.png,cross,P003,test
images/c02.png,longi,P003,test
~~~

示例只有三组，适合验证数据能否读入。实际实验先按匿名患者编号分组，再将整组分配给一个子集。同一患者的不同视频应沿用同一编号。只有采集序列编号时，记录划分单位为序列，并说明患者可能重复。相同图像的改名副本需要在整理清单时核查，脚本会检查路径重复与分组跨集。

~~~powershell
& .\.venv\Scripts\python.exe lessons/03_view_cnn/train.py --manifest "D:\my-data\views.csv" --output outputs/my_views
~~~

支持单帧、8 位灰度或 RGB/RGBA 等常见图片。测试结果表可按 actual 与 predicted 筛出误判，再用 sample 列定位原图。输入目录和本地报告可以放在仓库外。

## 遇到问题时

| 现象 | 怎么查 | 修复后如何确认 |
| --- | --- | --- |
| 提示找不到 torch | 核对安装与训练是否使用本页同一个 python.exe | 用同一解释器执行 `-c "import torch; print(torch.__version__)"` |
| 提示 group crosses splits | 在 CSV 中筛选报出的编号，查看它出现在哪些子集 | 将这个组的全部帧移至同一子集，重新核对各子集的类别数量 |
| 提示 both cross and longi examples are required | 按 split 和 label 统计行数 | 补齐相应子集的样本或调整整组划分，再启动训练 |
| 指标很好，但换一批图后效果下降 | 查同患者跨集、视频近邻帧、屏幕文字或边框等线索，以及新旧来源差异 | 修正数据处理后，另留独立分组进行最终评估，记录两类各自的错误 |
| 加载图像失败 | 按报错路径检查文件是否存在、可打开且为支持的单帧图像 | 先用少量完整分组验证清单，再扩大规模 |

下一步进入 [04 · U-Net 分割](../04_unet/README.md)，从判断整张图的类别进阶到逐像素预测。
