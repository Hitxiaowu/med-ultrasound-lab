# 医学超声图像实验室

**[打开在线手册](https://hitxiaowu.github.io/med-ultrasound-lab/)**　·　[医学影像基础](docs/imaging-basics.md)　·　[下载课程 ZIP](https://github.com/Hitxiaowu/med-ultrasound-lab/archive/refs/heads/main.zip)　·　[反馈问题](https://github.com/Hitxiaowu/med-ultrasound-lab/issues/new?template=course-feedback.yml)

手机、电脑打开就能练习。无需登录、下载、安装 Python 或准备自己的影像。

> 因为淋过雨，所以我想给后人撑伞。

一张超声图里，亮点的位置和深浅分别由什么决定？先用一次回声学会读图，再学着检查标注、训练模型，最后拿着一份能复算的报告，解释模型在哪些图上犯了错。

## 第一次来，从学习地图选一条路线

在本地双击 [交互手册](handbook/med-ultrasound-handbook.html)，或打开 [简介版](使用手册-简介.html)。v0.16 包含 30 节基础课、60 道独立练习、6 个加练和 8 个代码章节。交互版有六个学习阶段，可以按完全零基础、医学生、计算机学生或科研实践选择路线。下方「标记完成」由你自己控制。想连续阅读所有章节可选「完整阅读」。

1. **A · 回声与切面。** 先移动两枚圆片，观察投影与断层的区别。再改回声时间和强弱，逐列扫出一张合成图。连续改变探头的角度，说说轮廓为什么会变。
2. **B · 像素与标注。** 点图读数，再看金色轮廓，也可自己圈出暗区。指出漏画与多画，再比较均值和中值如何处理一个异常亮点。
3. **C · 电脑怎样学习。** 换一组纹理图，用四张图选规则，两张新图做测试。把错图放进成绩表，再到第 00 章读自己的程序输出。

### 浏览器里的两次实验和综合项目

- [A05 虚拟扫查](https://hitxiaowu.github.io/med-ultrasound-lab/#a05)　调节取景深度、焦点和补偿，保存任务记录。
- [B10 标注与分割工作台](https://hitxiaowu.github.io/med-ultrasound-lab/#case-error)　在同一合成样本上比较两套流程，核对漏选和多选，导出叠图、参数和离线报告。
- [C15 综合项目](https://hitxiaowu.github.io/med-ultrasound-lab/#c15)　先用验证集确定方案，再在相同留出样本上比较纹理阈值、特征支持向量机、多层感知机和小型卷积网络。B10 带入的区域仅用于额外观察。

基础课提供 16 个可调数学例子。模型在浏览器本地计算，实验设置与模型参数只在当前页面保留，刷新前请导出报告。教学样本和简化物理模型不用于临床判断。

**想自己跑代码？** 在 Windows 安装 64 位 Python 3.11，完整解压[课程 ZIP](https://github.com/Hitxiaowu/med-ultrasound-lab/archive/refs/heads/main.zip)，双击 `开始实验.cmd`。首次运行需联网。看到 150 个训练样本和 50 个测试样本后，打开 `outputs/texture_svm.png` 对照[第 00 章](lessons/00_start/README.md#运行与核对)读图。也可以按[手动安装说明](lessons/00_start/README.md#准备环境)逐步操作。

**想离线学习？** 在[手册首页](https://hitxiaowu.github.io/med-ultrasound-lab/)点「下载离线手册」，双击保存的 HTML 文件即可。网页打不开时，请看 [GitHub 下载步骤](handbook/README.md#从-github-下载并打开)。课程 ZIP 中另附 `使用手册-简介.html`。

| 手里有什么 | 从哪一步开始 |
| --- | --- |
| 源码包，根目录有 `lessons` | 手册使用合成纹理。按 [第 00 章](lessons/00_start/README.md) 配置环境，七个默认实验都能自己生成样本 |
| 完整教学包，另有 `data/图像处理` 和 `data/Cross-section` | 手册使用随包真实 ROI。答题后先按 [第 00 章](lessons/00_start/README.md) 安装，再到 [第 02 章](lessons/01_texture_svm/README.md#真实影像练习) 复算，再从 [影像指南](docs/source-data.md) 选其他任务 |
| 在 GitHub 上直接阅读 | 从下面的表格进入章节，先看输出示例和核对方法 |

![合成纹理与两组模型的混淆矩阵](docs/texture-svm-preview.png)

| 从这里开始 | 你会得到什么 |
| --- | --- |
| [第一次运行 · CPU 快速开始](lessons/00_start/README.md) | 建立环境，生成第一张实验图，核对样本数量 |
| [想学图像和标注 · ROI 检查](lessons/01_roi/README.md) | 查看二值掩膜、区域灰度和轮廓叠加图 |
| [已了解机器学习 · SVM 对照实验](lessons/01_texture_svm/README.md) | 在同一测试集上比较两组特征，读懂两类误判 |
| [第一次训练 CNN · 切面分类流程](lessons/03_view_cnn/README.md) | 用 CPU 训练小型卷积网络，按组划分样本，查看预测错的图像 |
| [逐像素预测 · U-Net 分割](lessons/04_unet/README.md) | 训练分割模型，读取二值掩膜或 Labelme 多边形，结合误差叠图解释 Dice 和 IoU |
| [目标检测 · 读框与查错](lessons/05_detection/README.md) | 将参考框画回原图，运行暗区检测，逐框解释误检、漏检和定位偏差 |
| [视频推理 · 测量整段耗时](lessons/06_video/README.md) | 在同一视频上对比两种检测分辨率，找到最耗时的步骤，并检查速度变化对检测结果的影响 |
| [结课项目 · 加入纹理后，哪些图改判了？](lessons/07_project/README.md) | 处理重复图、完成五折对照实验，输出带错例的网页报告与逐图预测表 |
| [想换自己的数据 · 单图与掩膜](lessons/01_roi/README.md#接入自己的图像) | 验证输入格式、尺寸与坐标是否匹配 |
| [使用随包的原始影像](docs/source-data.md) | 直接运行真实数据练习，了解原图、类别、分割多边形与检测框的对应关系 |

## 交互实验室

先读[医学影像基础](docs/imaging-basics.md)，了解超声、X 线、CT 和 MRI 的区别，认识切面与标注。下面五个实验也能在离线交互手册里操作。

| 实验 | 可以验证的现象 |
| --- | --- |
| [灰度与直方图](https://hitxiaowu.github.io/med-ultrasound-lab/#lab-gray) | 调亮度和对比度，观察像素何时挤到黑端或白端 |
| [卷积核滑动](https://hitxiaowu.github.io/med-ultrasound-lab/#lab-convolution) | 逐格算出特征值，比较平滑与找边缘 |
| [Dice 与 IoU](https://hitxiaowu.github.io/med-ultrasound-lab/#lab-overlap) | 拖动预测掩膜，复算重合、多画与漏画怎样进入公式 |
| [U-Net 的尺寸变化](https://hitxiaowu.github.io/med-ultrasound-lab/#lab-unet) | 沿着第 04 章模型逐层查看尺寸，核对拼接增加了多少通道 |
| [数据泄漏](https://hitxiaowu.github.io/med-ultrasound-lab/#lab-split) | 用同一批模拟患者比较按帧和按人划分，再追踪一张测试帧 |

## 三条自学路线

**零基础实验**　没有图像或显卡也能完成。按 [00 准备环境](lessons/00_start/README.md) → [01 检查掩膜](lessons/01_roi/README.md) → [02 比较特征](lessons/01_texture_svm/README.md) → [07 做报告](lessons/07_project/README.md) 学习。首次安装需要联网。运行每章前先看「先准备」，看到「仅完整包选做」就可以跳过。想继续深入，按 03 → 04 → 05 → 06 练习分类、分割、检测和视频。

**真实影像练习**　仅完整包。先[生成图集](lessons/00_start/README.md#真实影像练习)，从 [ROI 特征表](lessons/01_texture_svm/README.md#真实影像练习) 找到自己答过的样本，再到[结课项目](lessons/07_project/README.md#真实影像练习)追踪改判。也可以直接核对[切面](lessons/03_view_cnn/README.md#真实影像练习)、[分割轮廓](lessons/04_unet/README.md#真实影像练习)、[检测框](lessons/05_detection/README.md#真实影像练习)与[视频](lessons/06_video/README.md#真实影像练习)。先按各章说明安装对应依赖。

**科研进阶**　从每章的「科研进阶」进入。用合成图也能做[分组检查](lessons/03_view_cnn/README.md#科研进阶)、[指标复算](lessons/04_unet/README.md#科研进阶)、[阈值对照](lessons/05_detection/README.md#科研进阶)和[换折实验](lessons/07_project/README.md#科研进阶)。提交一张结果图、一行可核对的数据、一条有范围限制的结论。

### 安装后先自检

在项目根目录打开 PowerShell，完成第 00 章的基础安装后运行下面一行。它会列出当前 Python、基础依赖、选装模块和随包目录。只有基础依赖导入失败会让自检返回失败。

~~~powershell
& .\.venv\Scripts\python.exe tools/check_setup.py
~~~

遇到路径过长或打开文件失败，先将 ZIP 重新解压到较短目录，例如 `C:\course`，在新位置重新创建虚拟环境。更多问题见[第 00 章排错](lessons/00_start/README.md#卡住时先对照现象)。

## 使用与授权

**原创代码**按本仓库的[代码许可](LICENSE)使用。将代码用于收费产品或服务时，须在产品的「关于」「开源声明」或用户可查阅的随附文档中，单独注明项目名称、作者或贡献者及 GitHub 仓库链接，并保留版权和许可声明。

**原创中文讲义及示意图**采用 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。欢迎个人学习和非商业分享，也可作非商业改编。分享时请注明项目和作者、附上原作与许可链接，并标明所作修改。用于收费课程、付费资料或其他商业用途，须事先取得权利人的单独授权。

作品署名可写为「医学超声图像实验室，med-ultrasound-lab contributors」，再附项目地址、许可链接及改编说明。各章默认脚本现场生成合成样本，首页预览展示这些实验的输出。完整包中的超声影像、标注、旧课件及模型来自原始资料，复用范围请查阅各自的来源与授权说明。合成实验的准确率仅对应文中指定的任务和划分。

此前公开版本按[当时发布的许可](https://github.com/Hitxiaowu/med-ultrasound-lab/blob/6f868754c482b9b6e5a8782a60a908c2271f206c/README.md#使用与改写)使用。既有授权继续适用。

## 反馈与订阅

卡在哪一步，或想贡献新的练习？[贡献指南](CONTRIBUTING.md) 给出了报错反馈和提交改进的方法。项目发布后，可在 GitHub 仓库的 **Watch → Custom** 中选择 **Releases**，收到新教学包的发布通知。
