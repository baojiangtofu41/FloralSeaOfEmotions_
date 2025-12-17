/* sketch.js - 摘花互动版 (已修复崩溃与坐标对齐问题) */

let video;
let faceMesh, handPose;
let faces = [], hands = [];
let isLoaded = false;

// 视觉元素
let particleSystem;
let heldFlower = null; // 当前手里正在捏着的花
let floatingFlowers = []; // 背景里飞舞的花

// 情绪与配置
let currentMood = 'NEUTRAL';
let currentConfig = {};
const MOOD_CONFIGS = {
  HAPPY:   { color: [255, 180, 60] },
  SAD:     { color: [100, 120, 220] },
  ANGRY:   { color: [220, 50, 50] },
  FEARFUL: { color: [100, 220, 180] },
  NEUTRAL: { color: [220, 220, 220] }
};

function preload() {
  // 【关键修复1】强制使用 WebGL，防止 Edge/Chrome 崩溃
  ml5.setBackend("webgl");

  // 加载模型
  faceMesh = ml5.faceMesh({ maxFaces: 1, refineLandmarks: true, flipHorizontal: true });
  handPose = ml5.handPose({ maxHands: 1, flipHorizontal: true });
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  particleSystem = new ParticleSystem();

  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();

  // 启动检测
  faceMesh.detectStart(video, results => faces = results);
  handPose.detectStart(video, results => hands = results);
}

function draw() {
  background(10, 10, 15); 

  // --- 1. 身体轮廓 & 计算视频缩放比例 ---
  // 我们需要算出视频为了铺满屏幕，具体的缩放和偏移量
  let scaleF = max(width / video.width, height / video.height);
  let scaledW = video.width * scaleF;
  let scaledH = video.height * scaleF;
  let offsetX = (width - scaledW) / 2;
  let offsetY = (height - scaledH) / 2;

  drawBodySilhouette(scaleF, offsetX, offsetY);

  // --- 2. 处理已放飞的花朵 ---
   // --- 2. 处理已放飞的花朵 (修改版：永不消失的花园) ---
  
  // 限制一下最大数量，不然摘了几百朵后电脑会卡死
  // 如果花朵超过 50 朵，就删掉最早的那一朵
  if (floatingFlowers.length > 60) {
    floatingFlowers.shift();
  }

  for (let i = 0; i < floatingFlowers.length; i++) {
    let f = floatingFlowers[i];
    
    // 【修改点1】强制保持不透明，防止花朵变淡消失
    f.opacity = 255; 
    
    f.update();
    f.display();
    
    // 【修改点2】循环逻辑：如果飞出屏幕，就让它从另一边回来
    
    // 如果飞出顶部 -> 从底部回来
    if (f.pos.y < -50) {
      f.pos.y = height + 50;
      f.pos.x = random(width); // 随机换个位置出现，更有趣
    }
    // 如果飞出底部（有的花可能会下落） -> 从顶部回来
    else if (f.pos.y > height + 50) {
      f.pos.y = -50;
    }
    
    // 如果飞出左边 -> 从右边回来
    if (f.pos.x < -50) f.pos.x = width + 50;
    // 如果飞出右边 -> 从左边回来
    else if (f.pos.x > width + 50) f.pos.x = -50;
  }

  // 准备关键坐标
  let faceCenter = null;
  let handCenter = null;
  let isPinching = false;

  // --- 3. 面部逻辑 ---
  if (faces.length > 0 && faces[0].keypoints) {
    let face = faces[0];
    isLoaded = true;
    let nose = face.keypoints[1];
    
    // 【关键修复2】使用正确的坐标转换，而不是简单的 map
    faceCenter = transformPoint(nose.x, nose.y, scaleF, offsetX, offsetY);

    // 情绪识别
    if (typeof estimateEmotion === 'function') {
      let analysis = estimateEmotion(face);
      currentMood = analysis.mood;
      currentConfig = MOOD_CONFIGS[currentMood];
      
      if (!heldFlower) {
        particleSystem.emit(faceCenter.x, faceCenter.y, currentConfig.color);
      }
    }
    
    drawFaceOutline(face, scaleF, offsetX, offsetY);
  }

  // --- 4. 手部逻辑 ---
  if (hands.length > 0) {
    let hand = hands[0];
    let indexTip = hand.keypoints[8];
    let thumbTip = hand.keypoints[4];
    
    // 转换手部坐标
    let idxPt = transformPoint(indexTip.x, indexTip.y, scaleF, offsetX, offsetY);
    let thmPt = transformPoint(thumbTip.x, thumbTip.y, scaleF, offsetX, offsetY);
    
    handCenter = { x: (idxPt.x + thmPt.x) / 2, y: (idxPt.y + thmPt.y) / 2 };
    
    let pinchDist = dist(idxPt.x, idxPt.y, thmPt.x, thmPt.y);
    isPinching = pinchDist < 60; // 稍微调大了一点判定距离，手感更好

    drawHandOutline(hand, isPinching, scaleF, offsetX, offsetY);

    // --- 交互状态机 ---
    if (isPinching) {
      if (heldFlower) {
        heldFlower.updateHandPosition(handCenter.x, handCenter.y);
      } else if (faceCenter) {
        let distToFace = dist(handCenter.x, handCenter.y, faceCenter.x, faceCenter.y);
        // 判定距离放宽到 180，更容易摘取
        if (distToFace < 180) { 
           heldFlower = new InteractFlower(currentMood, currentConfig);
           heldFlower.pos = createVector(faceCenter.x, faceCenter.y);
        }
      }
    } else {
      if (heldFlower) {
        let dirX = (handCenter.x - width/2) / width;
        let dirY = (handCenter.y - height/2) / height;
        heldFlower.release(dirX, dirY);
        floatingFlowers.push(heldFlower);
        heldFlower = null;
      }
    }
  }

  // --- 5. 绘制当前拿着的花 ---
  if (heldFlower) {
    heldFlower.display();
  }

  particleSystem.updateAndDisplay();
  
  if (isLoaded) {
     let el = document.getElementById('loading-text');
     if(el) el.style.display = 'none';
  }
}

// --- 辅助函数 ---

// 【新增】通用的坐标转换函数：解决视频被裁剪后的坐标对齐问题
function transformPoint(videoX, videoY, scaleF, offsetX, offsetY) {
  // ml5 flipHorizontal: true 时，x 坐标是翻转的
  // 我们的 video 也是镜像绘制的 (scale(-1, 1))
  // 所以直接计算即可，但需要处理 object-fit: cover 带来的偏移
  return {
    x: videoX * scaleF + offsetX,
    y: videoY * scaleF + offsetY
  };
}

function drawBodySilhouette(scaleF, offsetX, offsetY) {
  push();
  // 移动到绘制区域的中心，准备镜像
  translate(width, 0); 
  scale(-1, 1); 
  
  // 注意：因为我们做了镜像，画图时坐标系反转了
  // 为了让图像居中铺满，我们需要反向计算绘制位置
  // 这里的逻辑有点绕，但这种写法可以确保 video 铺满窗口
  image(video, -offsetX, offsetY, video.width * scaleF, video.height * scaleF);
  pop();
  
  fill(5, 5, 10, 200);
  rect(0, 0, width, height);
}

function drawFaceOutline(face, scaleF, offsetX, offsetY) {
  push();
  noFill();
  stroke(255);
  strokeWeight(3);
  
  let silhouette = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  beginShape();
  for(let i of silhouette) {
    let kp = face.keypoints[i];
    let pt = transformPoint(kp.x, kp.y, scaleF, offsetX, offsetY);
    vertex(pt.x, pt.y);
  }
  endShape(CLOSE);
  pop();
}

function drawHandOutline(hand, isPinching, scaleF, offsetX, offsetY) {
  push();
  noFill();
  stroke(isPinching ? color(255, 200, 100) : color(255));
  strokeWeight(3);
  
  let fingers = [
    [0,1,2,3,4], [0,5,6,7,8], [0,9,10,11,12], [0,13,14,15,16], [0,17,18,19,20]
  ];
  
  for (let finger of fingers) {
    beginShape();
    for (let i of finger) {
      let kp = hand.keypoints[i];
      let pt = transformPoint(kp.x, kp.y, scaleF, offsetX, offsetY);
      vertex(pt.x, pt.y);
    }
    endShape();
  }
  pop();
}

function windowResized() { resizeCanvas(windowWidth, windowHeight); }