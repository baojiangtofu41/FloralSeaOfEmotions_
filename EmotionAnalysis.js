const PALETTE = { mouthLeft: 61, mouthRight: 291, mouthTop: 13, mouthBottom: 14, eyebrowLeftInner: 55, eyeLeftTop: 159, eyeLeftBottom: 145 };
function estimateEmotion(face) {
  if (!face || !face.keypoints) return { mood: 'NEUTRAL', smile: 0, open: 0, brow: 0 };
  let kp = face.keypoints;
  let mouthW = dist(kp[PALETTE.mouthLeft].x, kp[PALETTE.mouthLeft].y, kp[PALETTE.mouthRight].x, kp[PALETTE.mouthRight].y);
  let mouthH = dist(kp[PALETTE.mouthTop].x, kp[PALETTE.mouthTop].y, kp[PALETTE.mouthBottom].x, kp[PALETTE.mouthBottom].y);
  let mouthRatio = mouthH / mouthW; 
  let mouthCenterY = (kp[PALETTE.mouthTop].y + kp[PALETTE.mouthBottom].y) / 2;
  let cornersY = (kp[PALETTE.mouthLeft].y + kp[PALETTE.mouthRight].y) / 2;
  let smileFactor = mouthCenterY - cornersY; 
  let eyeLeftH = dist(kp[PALETTE.eyeLeftTop].x, kp[PALETTE.eyeLeftTop].y, kp[PALETTE.eyeLeftBottom].x, kp[PALETTE.eyeLeftBottom].y);
  let browDist = dist(kp[PALETTE.eyebrowLeftInner].x, kp[PALETTE.eyebrowLeftInner].y, kp[PALETTE.eyeLeftTop].x, kp[PALETTE.eyeLeftTop].y);
  let browStress = browDist / eyeLeftH; 

  let detected = 'NEUTRAL';
  if (mouthRatio > 0.3) detected = 'FEARFUL';
  else if (smileFactor > 2) detected = 'HAPPY';
  else if (browStress < 0.9) detected = 'ANGRY';
  else if (smileFactor < -1) detected = 'SAD';

  return { mood: detected, smile: smileFactor, open: mouthRatio, brow: browStress };
}