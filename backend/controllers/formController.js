const googleFormsService = require('../services/googleFormsService');
const { createOAuth2Client } = require('../config/googleAuth');
const { query } = require('../config/db');

const saveDraft = async (req, res, next) => {
  try {
    const { title, questions, draftId } = req.body;
    const userId = req.user.id;

    if (!title || !Array.isArray(questions)) {
      return res.status(400).json({ error: 'Invalid request. Title and questions are required.' });
    }

    if (draftId) {
      const result = await query(`
        UPDATE drafts
        SET title = $1, questions = $2, question_count = $3, status = 'draft', updated_at = NOW()
        WHERE id = $4 AND user_id = $5
        RETURNING id
      `, [title, JSON.stringify(questions), questions.length, draftId, userId]);

      if (!result.rows[0]) {
        return res.status(404).json({ error: 'Draft not found' });
      }

      return res.json({ success: true, draftId, message: 'Draft updated successfully' });
    }

    const result = await query(`
      INSERT INTO drafts (user_id, title, questions, question_count, status)
      VALUES ($1, $2, $3, $4, 'draft')
      RETURNING id
    `, [userId, title, JSON.stringify(questions), questions.length]);

    res.json({ success: true, draftId: result.rows[0].id, message: 'Draft saved successfully' });
  } catch (error) {
    console.error('Save draft error:', error);
    next(error);
  }
};

const getUserDrafts = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT id, title, questions, question_count, status, created_at, updated_at
      FROM drafts
      WHERE user_id = $1
      ORDER BY updated_at DESC
    `, [req.user.id]);

    res.json({ success: true, drafts: result.rows, count: result.rows.length });
  } catch (error) {
    next(error);
  }
};

const getDraftById = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT id, title, questions, question_count, status, created_at, updated_at
      FROM drafts
      WHERE id = $1 AND user_id = $2
    `, [req.params.draftId, req.user.id]);

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Draft not found' });
    }

    res.json({ success: true, draft: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteDraft = async (req, res, next) => {
  try {
    const result = await query(
      'DELETE FROM drafts WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.draftId, req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Draft not found' });
    }

    res.json({ success: true, message: 'Draft deleted successfully' });
  } catch (error) {
    next(error);
  }
};

const generateForm = async (req, res, next) => {
  try {
    const { title, questions, draftId } = req.body;

    if (!title || !Array.isArray(questions)) {
      return res.status(400).json({ error: 'Invalid request. Title and questions are required.' });
    }

    if (!req.user.access_token) {
      return res.status(401).json({ error: 'Google authentication required', requiresAuth: true });
    }

    const oauth2Client = createOAuth2Client();
    oauth2Client.setCredentials({
      access_token: req.user.access_token,
      refresh_token: req.user.refresh_token
    });

    let credentials = null;
    const formData = await googleFormsService.createForm(title, questions, oauth2Client);

    if (oauth2Client.credentials.access_token !== req.user.access_token) {
      credentials = oauth2Client.credentials;
    }

    if (draftId) {
      const ownedDraft = await query('SELECT id FROM drafts WHERE id = $1 AND user_id = $2', [draftId, req.user.id]);
      if (!ownedDraft.rows[0]) {
        return res.status(404).json({ error: 'Draft not found' });
      }
    }

    if (credentials?.access_token) {
      await query(`
        UPDATE users
        SET access_token = $1,
            refresh_token = COALESCE($2, refresh_token),
            updated_at = NOW()
        WHERE id = $3
      `, [credentials.access_token, credentials.refresh_token || null, req.user.id]);
    }

    const formResult = await query(`
      INSERT INTO forms (
        user_id, draft_id, title, form_id, view_url, edit_url,
        question_count, questions, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'published')
      RETURNING id
    `, [
      req.user.id,
      draftId || null,
      title,
      formData.formId,
      formData.viewUrl,
      formData.editUrl,
      questions.length,
      JSON.stringify(questions)
    ]);

    if (draftId) {
      await query('DELETE FROM drafts WHERE id = $1 AND user_id = $2', [draftId, req.user.id]);
    }

    res.json({
      success: true,
      formId: formData.formId,
      viewUrl: formData.viewUrl,
      editUrl: formData.editUrl,
      databaseId: formResult.rows[0].id,
      questionCount: questions.length
    });
  } catch (error) {
    console.error('Form generation error:', error);

    if (error.requiresAuth || error.statusCode === 401) {
      return res.status(401).json({ error: error.message, requiresAuth: true });
    }

    if (error.message?.includes('invalid_grant') || error.message?.includes('invalid_credentials')) {
      return res.status(401).json({ error: 'Google authentication expired. Please reconnect your account.', requiresAuth: true });
    }

    if (error.message?.includes('insufficient authentication scopes')) {
      return res.status(401).json({ error: 'Insufficient permissions. Please reconnect your Google account.', requiresAuth: true });
    }

    next(error);
  }
};

const getUserForms = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT id, title, form_id, view_url, edit_url, question_count, questions,
             status, created_at, updated_at
      FROM forms
      WHERE user_id = $1
      ORDER BY created_at DESC
    `, [req.user.id]);

    res.json({ success: true, forms: result.rows, count: result.rows.length });
  } catch (error) {
    next(error);
  }
};

module.exports = { saveDraft, getUserDrafts, getDraftById, deleteDraft, generateForm, getUserForms };