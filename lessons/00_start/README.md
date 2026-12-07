# 00 · 在 CPU 上跑出第一张图

先导课 C 的两张考题变成了 50 张。先认出一张「真细、猜粗」的图应该记在哪一格，再去看程序的成绩单。 [回看先导练习](../../docs/imaging-basics.md#c--电脑怎样从例子中学习)

**先准备**　一台 Windows 电脑，首次安装依赖时能联网。把压缩包解压到较短的可写目录，例如 `C:\course`。不要在压缩包预览窗口里运行命令。

**完成标志**　终端出现 150 个训练样本和 50 个测试样本，打开结果图能看到两张混淆矩阵。所用样本由脚本现场生成。

[零基础实验](#零基础实验) · [真实影像练习](#真实影像练习) · [科研进阶](#科研进阶)

## 零基础实验

**快捷路线 · 双击运行。** [下载 GitHub 公开源码包](https://github.com/Hitxiaowu/med-ultrasound-lab/archive/refs/heads/main.zip)并完整解压。已有本版课程包就直接打开它。安装 64 位 Python 3.11 后，在有 `requirements.txt` 的文件夹双击 `开始实验.cmd`。如果 Windows 隐藏扩展名，文件名会显示为「开始实验」。

它会在项目内创建或复用 `.venv`（独立的 Python 环境），首次联网安装基础依赖，完成自检并生成 `outputs/texture_svm.png`。安装期间请保留命令窗口。看到结果图后跳到[运行与核对](#运行与核对)，可以直接读图。遇到报错先看窗口最后几行，再对照[排错表](#卡住时先对照现象)。

如果你没有自己的图片，从这里开始就可以。所有章节都先给出自动生成样本的命令。看到「真实影像练习」可直接跳过。「科研进阶」里的对照与思考题也能用合成结果完成。

如果你还没接触过编程，可以把这次实验想成一次开卷小测。程序先生成 200 张图，拿 150 张带答案的图学习，再用剩下的 50 张考它。你负责看成绩单，找出它把哪类图认错了。

| 第一次看到的词 | 在这里指什么 | 你能在哪里看到它 |
| --- | --- | --- |
| 项目根目录 | 解压后放着整套课程的那一层文件夹 | 同时有 README.md、requirements.txt 和 lessons |
| 终端 | 输入命令、阅读运行结果的窗口 | 本章使用 Windows PowerShell，复制代码块中的命令并回车 |
| 虚拟环境 | 这门课单独使用的 Python 和依赖 | 下面创建的 .venv 文件夹。之后的命令会直接使用它 |
| 输出 | 程序算出来并写入文件的结果 | 首次运行后生成的 outputs 文件夹 |

如果你还没准备好安装软件，先用浏览器打开交互手册的「读图挑战」。随意选一张，看看程序怎样把你感受到的明暗变化变成一个数。

## 准备环境

下面是手动安装路线，适合想了解每个步骤或需要排错的读者。快捷路线已成功时可跳过。

已验证环境为 Windows、Python 3.11.9、CPU。下载项目并解压，在包含 README.md 和 requirements.txt 的文件夹中打开 PowerShell。先确认位置与解释器。

在 Windows 资源管理器中打开这个文件夹，点击地址栏，输入 `powershell` 并按回车即可。若尚未安装 Python，可从 [Python 官方 Windows 下载页](https://www.python.org/downloads/windows/) 获取 Python 3.11 的 64 位安装程序。安装时勾选将 python.exe 加入 PATH，完成后重新打开 PowerShell。

~~~powershell
Get-Location
Test-Path requirements.txt
python --version
~~~

第二行应返回 True。随后用下面的命令创建项目专用环境，并把运行实验所需的包装进去。首次安装需要联网。

~~~powershell
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
~~~

安装完成后运行一次自检。它只读取环境信息，不会安装软件或改动数据。

~~~powershell
& .\.venv\Scripts\python.exe tools/check_setup.py
~~~

看到 `[OK]` 的基础依赖和「可以开始」就能继续。没有 `data`、PyTorch 或 OpenCV 不妨碍完成 00 → 01 → 02 → 07。路径过长时，请把原压缩包重新解压到短目录，并在新位置重新创建虚拟环境。

## 运行与核对

~~~powershell
& .\.venv\Scripts\python.exe lessons/01_texture_svm/demo.py
Invoke-Item outputs/texture_svm.png
~~~

**打开图后先看这里。** 左侧四幅图是测试集的合成纹理。右侧两张表叫混淆矩阵，行表示真实类别，列表示模型的判断。每张表四个格子的数值加起来应为 50，每张测试图贡献一次预测。用默认参数运行时，本项目验收环境得到 46% 和 80%。先找第二张表右上角的数字。它记录的是哪种错误？

<details><summary>核对一张错图的去向，再算两次准确率</summary><p>沿着行找 Actual（真实类别）里的 Fine（细），沿着列找 Predicted（预测类别）里的 Coarse（粗），交叉处的 4 说明有 4 张细颗粒被猜成粗颗粒。第一张表答对 12 + 11 = 23 张，第二张答对 21 + 19 = 40 张。分别除以 50 得到 46% 和 80%。再读左下角的数，判断另一种误判减少了几张。</p></details>

想继续基础路线，去[第 01 章核对暗区标注](../01_roi/README.md)。已经熟悉掩膜，可以[直接比较两套特征](../01_texture_svm/README.md#怎么读结果)。

如果找不到依赖文件，回到第一步定位项目根目录。如果提示找不到模块，运行下方命令核对解释器，再用上方同一路径安装依赖。

~~~powershell
& .\.venv\Scripts\python.exe -c "import sys; print(sys.executable)"
~~~

## 卡住时，先对照现象

| 你看到什么 | 先做什么 | 怎样知道修好了 |
| --- | --- | --- |
| 双击后提示找不到 Python | 安装 64 位 Python 3.11，勾选加入 PATH，再重新打开课程目录 | 运行 `python --version` 或 `py -3.11 --version` 能看到版本 |
| 提示已有环境损坏 | 重新解压到新目录，再双击「开始实验」 | 自检显示基础依赖正常 |
| 出现 WinError 206 或文件名过长 | 换短目录重新解压并重建环境，例如 `C:\course` | 重跑自检，再打开本章结果图 |
| 终端左侧出现 `>>>` | 这是 Python 交互窗口。输入 `exit()`，回到 PowerShell 再粘贴命令 | 提示符显示当前目录，能执行 `Get-Location` |
| 找不到 requirements.txt | 回到解压后的目录，找到包含该文件的一层，重新从地址栏打开 PowerShell | `Test-Path requirements.txt` 返回 True |
| 安装阶段出现 ProxyError 或超时 | 确认电脑能连接软件源，恢复网络后重跑安装命令。等待时可先读图 | 安装命令结束后，下面的导入检查显示 OK |
| 出现 ModuleNotFoundError | 看报错最后一行，用本章的 .venv 解释器重新安装基础依赖 | 同一个解释器通过导入检查 |
| 运行结束却没弹窗 | 从根目录打开 outputs 文件夹，双击 texture_svm.png | 能看到两张混淆矩阵，每张四格合计 50 |

~~~powershell
& .\.venv\Scripts\python.exe -c "import numpy, scipy, sklearn, matplotlib, PIL; print('OK')"
~~~

**停下来试一次。** 假设一张矩阵的左上和右下分别是 21、19，测试集共 50 张。先自己计算答对了几张，再看答案。

<details><summary>展开核对答案</summary><p>两个对角格都是答对的图。21 + 19 = 40，所以答对 40 张，答错 10 张，准确率为 40 ÷ 50 = 80%。如果算成了 20%，你加的是两个误判格。</p></details>

## 真实影像练习

**仅完整包选做。** 如果解压后能看到 `data/图像处理` 和 `data/Cross-section`，运行下面两行生成并打开图集。没有这两个文件夹也能继续后面所有章节的零基础实验。

~~~powershell
& .\.venv\Scripts\python.exe tools/practice_real_data.py look
Invoke-Item outputs/real/look/gallery.png
~~~

图中三行依次来自 Cross-section、S0 和 S1。先比较两张亮暗相近的 ROI，观察内部颗粒，再打开同目录的 `samples.csv`，用行名和列号找回原图。其中的路径从 `data` 开始计算。

若文件夹里看得到图片，命令却提示找不到图片，先把完整包解压到较短的位置，例如 `C:\course`，再从新的项目根目录运行。部分原始 TIFF 文件名很长，多层解压目录可能触及 Windows 的路径长度限制。

## 科研进阶

给这次实验留一张可复核的记录。写下数据来源、训练和测试数量、运行命令、随机种子（默认 42）和两组答对的张数。下面一行把依赖版本另存到刚生成的输出目录，方便以后查找差异。

~~~powershell
& .\.venv\Scripts\python.exe -m pip freeze | Set-Content -Encoding utf8 outputs/environment.txt
~~~

**想一想。** 两次实验的测试图各有 50 张，能说明它们用了相同的图吗？

<details><summary>展开核对思路</summary><p>数量相同只说明考题数相同。还要核对样本编号与划分规则。第 07 章的预测表给每张图记录了编号和折号，可以逐行核对。</p></details>

下一步进入 [01 · 检查图像与标注](../01_roi/README.md)。想先完成一份小作品，可以学完 [02 · 纹理分类](../01_texture_svm/README.md) 后直接进入 [07 · 对照实验与报告](../07_project/README.md)。
