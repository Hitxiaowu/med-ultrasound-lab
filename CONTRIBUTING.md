# 参与课程改进

如果某一步看不懂，请在仓库的 Issues 写明章节、你执行的命令、预期看到什么、实际看到了什么。遇到运行错误时，附上系统、Python 版本、下载的是源码还是完整包，以及报错最后几行。截图请使用合成样本，路径中的个人信息可自行替换。

改进讲义时，编辑 `lessons` 中对应章节的 `README.md`。写出复现步骤和一个读者能直接观察的完成标志。附带代码修改时，从项目根目录运行该章命令，说明使用的输入与结果，再提交 Pull Request。

两版网页手册均从章节讲义生成。在本项目的 Python 环境里执行以下命令，可将讲义修改同步到网页，保留两版各自的样式。

~~~powershell
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt Markdown beautifulsoup4
& .\.venv\Scripts\python.exe tools/build_handbook.py
& .\.venv\Scripts\python.exe tools/build_handbook_academic.py
& .\.venv\Scripts\python.exe tools/check_routes.py
~~~

交互版生成在 `handbook/med-ultrasound-handbook.html`。仓库首页和该目录的 `README.md` 都链接到这一份文件。检查脚本会验证每章的三条路线、默认实验是否依赖外部数据，以及两版手册内的链接。复测源码包时，请解压到没有原始影像目录的独立位置，避免脚本自动读取上级目录的资料。

先导讲义在 `docs/imaging-basics.md`，其中的注释标记对应 `tools/primer.html` 的同名片段。修改主标题或灰度表头时同步检查 `tools/build_handbook.py` 和章节回链。两版都嵌入第 01 章的像素、掩膜和第 02 章的六张教学样本。样本为讲解误判而选取，不用于估计模型性能。

两版共用的示范课和练习见 `tools/learning-units.html`、`tools/learning.js` 和 `tools/learning.css`。交互版的学习地图与进度管理见 `tools/learning-home.html`、`tools/course.js`。

在装有 Edge 的 Windows 电脑上，还可用下列命令重跑离线交互。Playwright（浏览器自动化工具）只供维护者测试使用。

~~~powershell
python -m pip install playwright
python tools/check_primer.py
python tools/check_course.py
~~~

在工作区提交更改后，运行下面任意一行生成新的 ZIP。请使用新的输出文件名。第一行打包当前提交，第二行另从指定的父目录读取 `图像处理` 与 `Cross-section` 的全部内容，并把六张真实 ROI 嵌入压缩包内的交互手册。完整包和其中的手册需一同核对原资料的分享范围。

~~~powershell
& .\.venv\Scripts\python.exe tools/package_course.py ../course-source.zip
& .\.venv\Scripts\python.exe tools/package_course.py ../course-full-local.zip --data ..
~~~
