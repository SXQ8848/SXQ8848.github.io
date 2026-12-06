# DeepSeek 鲸鱼娘桌宠素材

- 页面参考（用户指定）：https://genderswapai.com/zh-CN/ai-gijinka/deepseek/chibi
- 角色来源：上善无形（https://space.bilibili.com/4456176）；DeepSeek 女仆形象改编：ZipZipPipe（https://space.bilibili.com/4168597）。
- 参考图整理：TreapGoGo 鲸鱼娘开源资产库，https://treapgogo.github.io/deepseek-whale-girl/ 。
- 参考正面图：https://377r5r4oygyjmbto.public.blob.vercel-storage.com/public-media/v1/66a1d537506f09ed706b/images/ai-gijinka-chibi/deepseek-front.png
- 网页文件：`deepseek-girl.webp`（458 × 528，约 225 KiB）。由内置图像编辑工具基于参考图去除白底与地面阴影，输出透明 PNG，再按桌面显示高度的三倍缩小并编码为无损 WebP；保留透明背景，缩小后的图像未再做有损压缩。网页使用 CSS 轻摆与点击跳跃动画，形象来源链接也显示在桌宠气泡内。
- 这是社区拟人角色，不表示 DeepSeek 官方合作或背书。素材作者与来源如上，不纳入网站代码的许可声明。

## 分层角色与坐姿

`puppet.webp` 是以站立立绘和用户提供的漫画为参考、用内置图像工具绘制的透明部件图。上排依次为睁眼、眨眼、鼓腮的头部，中排为后发、衣裙、尾巴，下排为垂下的手臂、腿、挥手的手臂。运行时按肩、肘、髋、膝和后颈位置组合。拖动采用后颈支点，尾巴和发梢延迟回摆。

坐下和起身共用站立时的分层角色。髋部降低时，两只脚先后向外放成 V 形，小腿露出裙摆，双手收至腿前。`sitting.webp` 保留作早期坐姿参考。收起时的小图标使用 `deepseek-girl.webp`。

`walk.webp` 是行走时使用的透明部件图。绘图时以站立小鲸为参考，要求保留脸型、鲸耳、围裙与尾巴，画出向右的侧面、斜正面和斜背面步态。三行对应这三个视角，每行存放身体、腿和九个摆臂位置。网页按行进方向选择视角，根据实际移动距离让两条腿交替支撑和抬起。

绘制要求：保留蓝色鲸耳、发带、长发、女仆裙及围裙鲸鱼图案。按三行三列绘制互不粘连的透明部件。三种表情共用同一头部轮廓，肩与髋处留出旋转时所需的遮挡区域。自然下垂的手臂从肩头画至指尖，腿从大腿画至鞋尖。

## 原始动作图

`poses.webp`（1080 × 720）是早期绘制的动作图，上排第三格是坐姿参考。

动作图提示词要点：Use the standing whale girl as the identity and costume reference. Draw a transparent 3 × 2 full-body animation sheet, consistent head size, clean gutters, no human hands, text or floor. Top row: held at the waist with arms and legs dangling and a surprised face; same waist anchor, pouting and kicking in protest; sitting with eyes closed and hands in lap. Bottom row: two alternating walking steps and a friendly wave. Preserve the fin ears, blue hair, whale tail, maid headband, navy dress and whale apron.

## 站立立绘提示词

Use case: background-extraction. Edit target: the supplied full-body chibi DeepSeek whale-girl illustration. Remove only the white background and the oval ground shadow, producing a clean transparent RGBA character cutout for a website desktop pet. Preserve the exact existing character, front-facing pose, happy open eyes and mouth, three-head-tall proportions, dark-to-light blue long wavy hair, whale-fin ears, blue hair bows, white frilled maid headband, modest fully clothed navy-and-white maid dress with blue whale apron emblem, shoes, and the complete large whale tail on the right. Preserve all white lace, white apron, eye highlights and fine hair tips as opaque parts of the character. Do not redesign, change the face, add anything, or crop any hair, hands, shoes or tail. One character only, no text, no border, no backdrop. Keep the silhouette close to the original framing with only a small transparent margin.
