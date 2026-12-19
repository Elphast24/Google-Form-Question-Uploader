const { google } = require('googleapis');
const { createOAuth2Client } = require('../config/googleAuth');

const getGoogleErrorDetails = (error) => {
  const apiError = error.response?.data?.error;
  const status = error.code || error.status || error.response?.status || apiError?.code || 500;
  const reason = apiError?.errors?.[0]?.reason || error.cause?.message || '';
  const message = apiError?.message || error.message || 'Failed to create Google Form';
  return { status, reason, message };
};

const isTransientGoogleError = (error) => {
  const { status, reason } = getGoogleErrorDetails(error);
  return status >= 500 || reason === 'backendError' || reason === 'rateLimitExceeded';
};

const checkDriveQuotaExceeded = async (authClient) => {
  try {
    const drive = google.drive({ version: 'v3', auth: authClient });
    const { data } = await drive.about.get({ fields: 'storageQuota' });
    const limit = Number(data?.storageQuota?.limit);
    const usage = Number(data?.storageQuota?.usage);
    return Number.isFinite(limit) && limit > 0 && Number.isFinite(usage) && usage >= limit;
  } catch {
    return false;
  }
};

const mapGoogleFormsError = async (error, authClient) => {
  const { status, reason, message } = getGoogleErrorDetails(error);
  const lower = `${message} ${reason}`.toLowerCase();

  if (reason === 'storageQuotaExceeded' || lower.includes('storage quota')) {
    const err = new Error('Your Google Drive storage is full. Please free up space in Google Drive or sign in with another Google account.');
    err.statusCode = 403;
    return err;
  }

  if (status === 401 || lower.includes('invalid_grant') || lower.includes('invalid_credentials') || lower.includes('unauthenticated')) {
    const err = new Error('Google authentication expired. Please reconnect your account.');
    err.statusCode = 401;
    err.requiresAuth = true;
    return err;
  }

  if (
    reason === 'insufficientPermissions' ||
    lower.includes('insufficient authentication scopes') ||
    lower.includes('insufficient_scope') ||
    lower.includes('access_token_scope_insufficient')
  ) {
    const err = new Error('Insufficient Google permissions. Please reconnect your Google account.');
    err.statusCode = 401;
    err.requiresAuth = true;
    return err;
  }

  if (status === 429 || reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
    const err = new Error('Google Forms rate limit reached. Please wait a moment and try again.');
    err.statusCode = 429;
    return err;
  }

  if (reason === 'accessNotConfigured' || lower.includes('has not been used in project') || lower.includes('is disabled')) {
    const err = new Error('Google Forms API is not enabled for this Google Cloud project.');
    err.statusCode = 503;
    return err;
  }

  if (status === 400) {
    const err = new Error(`Invalid form data: ${message}`);
    err.statusCode = 400;
    return err;
  }

  if (status >= 500 && await checkDriveQuotaExceeded(authClient)) {
    const err = new Error('Your Google Drive storage is full. Please free up space in Google Drive or sign in with another Google account.');
    err.statusCode = 403;
    return err;
  }

  const err = new Error(status >= 500 ? 'Google Forms service failed to create the form. Please try again.' : message);
  err.statusCode = status >= 500 ? 502 : status;
  return err;
};

const withRetry = async (fn, authClient, retries = 2) => {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const { status } = getGoogleErrorDetails(error);
      if (status >= 500 && await checkDriveQuotaExceeded(authClient)) {
        throw error;
      }
      if (attempt === retries || !isTransientGoogleError(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
};

/**
 * Create Google Form from questions
 */
const createForm = async (title, questions, authOrAccessToken, refreshToken) => {
  let authClient = authOrAccessToken;
  if (!authClient || typeof authClient === 'string') {
    authClient = createOAuth2Client();
    authClient.setCredentials({
      access_token: authOrAccessToken,
      refresh_token: refreshToken
    });
  }

  try {
    const forms = google.forms({ version: 'v1', auth: authClient });

    // Create new form
    const createResponse = await withRetry(() => forms.forms.create({
      requestBody: {
        info: {
          title: title
        }
      }
    }), authClient);

    const formId = createResponse.data.formId;

    // Build batch update requests for questions
    const requests = questions.map((q, index) => {
      const request = {
        createItem: {
          item: {
            title: q.question_text,
            questionItem: {
              question: {
                required: q.required || false
              }
            }
          },
          location: {
            index: index
          }
        }
      };

      // Set question type and options
      switch (q.question_type) {
        case 'MULTIPLE_CHOICE':
          request.createItem.item.questionItem.question.choiceQuestion = {
            type: 'RADIO',
            options: (q.options || []).map(opt => ({ value: opt }))
          };
          break;

        case 'CHECKBOX':
          request.createItem.item.questionItem.question.choiceQuestion = {
            type: 'CHECKBOX',
            options: (q.options || []).map(opt => ({ value: opt }))
          };
          break;

        case 'DROPDOWN':
          request.createItem.item.questionItem.question.choiceQuestion = {
            type: 'DROP_DOWN',
            options: (q.options || []).map(opt => ({ value: opt }))
          };
          break;

        case 'SHORT_ANSWER':
          request.createItem.item.questionItem.question.textQuestion = {
            paragraph: false
          };
          break;

        case 'PARAGRAPH':
          request.createItem.item.questionItem.question.textQuestion = {
            paragraph: true
          };
          break;

        case 'LINEAR_SCALE':
          request.createItem.item.questionItem.question.scaleQuestion = {
            low: q.scale_min || 1,
            high: q.scale_max || 5
          };
          break;

        default:
          request.createItem.item.questionItem.question.textQuestion = {
            paragraph: false
          };
      }

      return request;
    });

    // Batch update form with questions
    if (requests.length > 0) {
      await withRetry(() => forms.forms.batchUpdate({
        formId: formId,
        requestBody: {
          requests: requests
        }
      }), authClient);
    }

    // Generate URLs
    const viewUrl = `https://docs.google.com/forms/d/${formId}/viewform`;
    const editUrl = `https://docs.google.com/forms/d/${formId}/edit`;

    return {
      formId: formId,
      viewUrl: viewUrl,
      editUrl: editUrl
    };
  } catch (error) {
    console.error('Google Forms API error:', error.response?.data || error);
    throw await mapGoogleFormsError(error, authClient);
  }
};

module.exports = {
  createForm
};