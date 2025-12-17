/* Flower.js - 摘花版 */

// 粒子系统：用于面部情绪的实时微粒（没摘下来之前）
class ParticleSystem {
  constructor() { this.particles = []; }
  emit(x, y, color) {
    for (let i = 0; i < 2; i++) {
      this.particles.push(new Particle(x, y, color));
    }
  }
  updateAndDisplay() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      let p = this.particles[i];
      p.update(); p.display();
      if (p.life < 0) this.particles.splice(i, 1);
    }
  }
}

class Particle {
  constructor(x, y, col) {
    this.pos = createVector(x + random(-5, 5), y + random(-5, 5));
    this.vel = createVector(random(-1, 1), random(-1, 1));
    this.life = 255; this.col = col; this.size = random(2, 5);
  }
  update() { this.pos.add(this.vel); this.life -= 5; }
  display() { noStroke(); fill(this.col[0], this.col[1], this.col[2], this.life); ellipse(this.pos.x, this.pos.y, this.size); }
}

// 可交互的花朵类
class InteractFlower {
  constructor(mood, config) {
    this.mood = mood;
    this.config = config;
    this.pos = createVector(0, 0);
    this.size = 0;
    this.maxSize = 100; // 手里拿着的时候稍微大一点
    
    // 状态: 'ON_FACE' (未生成实体), 'HELD' (在手里), 'RELEASED' (飞走了)
    this.state = 'HELD'; 
    
    // 飞行动力
    this.velocity = createVector(0, 0);
    this.opacity = 255;
    this.rotation = 0;
  }

  // 当被手拿着的时候，位置跟随手
  updateHandPosition(handX, handY) {
    this.pos.x = lerp(this.pos.x, handX, 0.2);
    this.pos.y = lerp(this.pos.y, handY, 0.2);
    // 生长动画
    if (this.size < this.maxSize) this.size += 2;
  }

  // 被放飞
  release(dirX, dirY) {
    this.state = 'RELEASED';
    // 给予一个向外、向上的力 (绿色箭头方向)
    let speed = random(2, 4);
    this.velocity = createVector(dirX * speed, -abs(dirY) * speed - 1); 
  }

  update() {
    if (this.state === 'RELEASED') {
      this.pos.add(this.velocity);
      this.rotation += 0.01;
      this.opacity -= 0.5; // 慢慢消失
    }
  }

  display() {
    push();
    translate(this.pos.x, this.pos.y);
    rotate(this.rotation);
    
    noStroke();
    let c = color(this.config.color);
    c.setAlpha(this.opacity);
    fill(c);

    // 绘制几何花朵
    beginShape();
    let petalCount = this.mood === 'ANGRY' ? 12 : 8;
    for (let a = 0; a < TWO_PI; a += 0.1) {
      let r = this.size * 0.4;
      if (this.mood === 'HAPPY') r += sin(a * petalCount) * 15;
      else if (this.mood === 'ANGRY') r += noise(a * 10) * 30;
      else r += cos(a * 5) * 10;
      vertex(r * cos(a), r * sin(a));
    }
    endShape(CLOSE);
    
    // 花芯
    fill(255, this.opacity);
    ellipse(0, 0, 10, 10);
    pop();
  }
}