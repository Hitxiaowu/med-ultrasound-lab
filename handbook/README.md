# 医学超声图像实验室｜交互手册

**[直接打开在线手册](https://hitxiaowu.github.io/med-ultrasound-lab/)**　·　[回声演示](https://hitxiaowu.github.io/med-ultrasound-lab/#basics)　·　[读图挑战](https://hitxiaowu.github.io/med-ultrasound-lab/#roi-quiz)　·　[交互实验室](https://hitxiaowu.github.io/med-ultrasound-lab/#interactive-labs)

用手机或电脑浏览器打开就能练习，无需登录、下载、安装 Python 或准备影像。

离线学习可双击本目录的 `med-ultrasound-handbook.html`。打开学习地图选择路线，点「开始第一课」即可分课学习。课程页支持查看术语、收藏和上下课切换，底部可手动标记完成。选择「完整阅读」可连续浏览所有章节和实验。

「我的学习」保存最近打开的课、完成情况、收藏、30 节基础课的首次答对率和重试掌握情况。浏览器会记住回声时间、幅度、切面角度、观察方向、圆片距离及异常亮点的数值。题目可反复重做。换浏览器、切换在线与离线版本时，先导出学习记录，再在新页面导入 JSON 文件。导入会替换当前记录。禁止本地存储时，可在离开前导出进度。

想运行程序，请在 Windows 上[下载课程 ZIP](https://github.com/Hitxiaowu/med-ultrasound-lab/archive/refs/heads/main.zip)，按[第 00 章](../lessons/00_start/README.md)安装 Python 3.11 并双击「开始实验」。单独保存的 HTML 包含网页练习，运行 Python 代码需另取课程包。

**离线使用**　打开[手册首页](https://hitxiaowu.github.io/med-ultrasound-lab/)，点「下载离线手册」，用浏览器打开保存的 `med-ultrasound-handbook.html`。讲义、图片、浏览器训练和图像工作台都在这一个文件里。

## 从 GitHub 下载并打开

如果在线页面加载失败，按下面三步保存同一份手册。

1. [进入交互手册的 HTML 文件页](med-ultrasound-handbook.html)。
2. 点击文件页右上角的 **Download raw file**（下载图标），保存 `med-ultrasound-handbook.html`。
3. 在下载目录中双击这个文件。如果系统用文本编辑器打开，右键选择 Edge、Chrome 等浏览器。

打开后点「交互实验室」，可以操作灰度与直方图、卷积核滑动、Dice 与 IoU、U-Net 尺寸变化和数据泄漏五个实验。

**在 GitHub 上看到 HTML 源码？** 这是文件查看页。下载 `.html` 后用浏览器打开本地文件即可。如果找不到单文件下载图标，可回到[仓库首页](../README.md)，点 **Code → Download ZIP**，解压后打开 `handbook/med-ultrasound-handbook.html`。

公开仓库里的手册用合成样本做读图挑战，可以单独转发这个 HTML 文件。带原始影像的完整教学包请按资料授权范围使用。
