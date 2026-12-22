# 小狗送信

能走进去的 3D 小世界：小狗沿小路把信送到亮灯的小屋。只做了电脑版，2026 年 12 月第一版。

- `index.html`：成品，单个文件，下载后双击就能玩，不联网
- 操作：WASD / 方向键 / 点地面走路，Shift 跑，拖鼠标转镜头，滚轮远近，空格坐下或投信，H 藏文字

## 接着改

    npm install
    pip install fonttools brotli
    python3 build.py        # src/ + scene-data.js → index.html

- `src/main.js`：场景、草木、镜头、操作、剧情、画质分档
- `src/glsl.js`：全部着色器（静态模型、草、枝叶、毛、天空、水、景深、泛光、调色）
- `src/dog.js`：小狗的毛、五官、走跑坐动画
- `src/sound.js`：声音，全部现场合成
- `src/page.html`：页面文字和样式
- `scene-data.js`：烘焙好的模型和光影（由 blender/ 生成）

只改玩法、颜色、小狗，不用碰 Blender。要改房子、道具、地形：

    pip install bpy==5.3.1 scipy numpy        # Python 3.13
    python3 blender/make_scene.py             # 生成 scene_generated.py
    python3 blender/scene_generated.py 220 scene.npz   # 建模并烘焙，两核约 25 分钟；试看用 16，约 2 分钟
    python3 blender/pack.py scene.npz scene-data.js
    python3 build.py

`blender/cottage_still.py` 是最初那张静态图的脚本，小屋的零件从它来。

## 记住这些

- 坐标 z 朝上，小屋在原点，门朝 -y。地形公式有三份，要一起改：`src/u.js` 的 hz、`src/glsl.js` 的 hz_、`make_scene.py` 的 gz
- 光分开烘焙：天光、月光反弹、窗光、门灯，所以灯可以单独亮
- 第三盏路灯在 `pack.py` 里被挪过位置，重新建模时留意
- 带子状的东西（草、毛、枝叶）在片元着色器里要先把 t 夹到 0–1，否则边缘会出黑白斑点
- 屋后是空的，镜头左右各限制约 66 度
- 性能：精致档每帧约 350–520 万三角面。Lisa 的电脑 30 多到 60 帧。世界变大要分区加载
- `python3 tools/shot.py 1100x688 g0=""` 可以在没有显卡的机器上截图检查

## 授权

three.js（MIT）、思源宋体 Noto Serif SC 子集（SIL OFL 1.1）。其余模型、贴图、声音都是代码生成的。
