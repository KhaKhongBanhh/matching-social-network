const AiDataset = require('./AiDataset.model');
const AiModelVersion = require('./AiModelVersion.model');
const AiTrainingRun = require('./AiTrainingRun.model');
const AiCensorshipLog = require('./AiCensorshipLog.model');
const SentimentAnalysisLog = require('./SentimentAnalysisLog.model');
const RecommendationCache = require('./RecommendationCache.model');
const RecommendationLog = require('./RecommendationLog.model');
const UserBehaviorLog = require('./UserBehaviorLog.model');
const SearchLog = require('./SearchLog.model');
const TrustScore = require('./TrustScore.model');
const TrustScoreLog = require('./TrustScoreLog.model');
const ReportCategory = require('./ReportCategory.model');
const UserReport = require('./UserReport.model');
const AppealRequest = require('./AppealRequest.model');

module.exports = {
  AiDataset,
  AiModelVersion,
  AiTrainingRun,
  AiCensorshipLog,
  SentimentAnalysisLog,
  RecommendationCache,
  RecommendationLog,
  UserBehaviorLog,
  SearchLog,
  TrustScore,
  TrustScoreLog,
  ReportCategory,
  UserReport,
  AppealRequest,
};
