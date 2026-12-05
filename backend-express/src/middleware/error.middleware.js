function errorHandler(error, _request, response, _next) {
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ status: 'error', message: 'Request body must contain valid JSON.' });
  }

  if (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600) {
    return response.status(error.statusCode).json({ status: 'error', message: error.message });
  }

  console.error('API request failed:', error.code || 'INTERNAL_SERVER_ERROR');
  return response.status(500).json({ status: 'error', message: 'An unexpected server error occurred.' });
}

module.exports = { errorHandler };
