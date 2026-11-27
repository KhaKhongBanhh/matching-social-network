const http = require('http');
const https = require('https');
const { models } = require('../../../utils/modelRegistry');

function getServiceUrl() {
  return process.env.AI_SERVICE_URL || 'http://localhost:5001';
}

class AiModerationService {
  /**
   * Gọi AI microservice để đánh giá nội dung tin nhắn
   * @param {string} content - Nội dung văn bản
   * @param {string} userId - ID người gửi
   * @returns {Promise<{moderation_status: string, moderation_label: string, moderation_score: number, moderation_warning: string|null, is_flagged: boolean, is_hate: boolean, is_toxic: boolean, action: string}>}
   */
  static async moderateContent(content, userId = null) {
    if (!content || typeof content !== 'string' || !content.trim()) {
      return {
        moderation_status: 'SAFE',
        moderation_label: 'LABEL_0',
        moderation_score: 1.0,
        moderation_warning: null,
        is_flagged: false,
        is_hate: false,
        is_toxic: false,
        action: 'ALLOW',
      };
    }

    try {
      const url = new URL('/evaluate', getServiceUrl());
      const postData = JSON.stringify({ content });

      const responseData = await new Promise((resolve, reject) => {
        const client = url.protocol === 'https:' ? https : http;
        const req = client.request(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData),
          },
          timeout: 4000,
        }, (res) => {
          let data = '';
          res.on('data', chunk => { data += chunk; });
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
            } else {
              reject(new Error(`AI service status ${res.statusCode}: ${data}`));
            }
          });
        });

        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error('AI service request timed out'));
        });

        req.write(postData);
        req.end();
      });

      const { label, is_flagged, is_hate, is_toxic, score, action, warning } = responseData;
      const moderation_status = is_hate ? 'BLOCKED' : (is_flagged ? 'FLAGGED' : 'SAFE');

      return {
        moderation_status,
        moderation_label: label || 'LABEL_0',
        moderation_score: score || 0.0,
        moderation_warning: warning || null,
        is_flagged: !!is_flagged,
        is_hate: !!is_hate,
        is_toxic: !!is_toxic,
        action: action || 'ALLOW',
      };
    } catch (err) {
      console.warn('[AiModerationService] Warning calling AI moderation service:', err.message);
      // Fallback an toàn nếu service AI chưa chạy hoặc timeout
      return {
        moderation_status: 'SAFE',
        moderation_label: 'LABEL_0',
        moderation_score: 1.0,
        moderation_warning: null,
        is_flagged: false,
        is_hate: false,
        is_toxic: false,
        action: 'ALLOW',
      };
    }
  }

  /**
   * Ghi log kiểm duyệt vào ai_data.ai_censorship_logs
   */
  static async logCensorship({ messageId, userId, moderationResult }) {
    try {
      if (!models.AiCensorshipLog) return;
      if (!moderationResult || moderationResult.moderation_status === 'SAFE') return;

      await models.AiCensorshipLog.create({
        content_type: 'MESSAGE',
        content_id: messageId,
        user_id: userId,
        result: moderationResult.moderation_status,
        confidence: moderationResult.moderation_score,
        reason: moderationResult.moderation_warning,
      });
    } catch (e) {
      console.error('[AiModerationService] Failed to record censorship log:', e.message);
    }
  }
}

module.exports = AiModerationService;
