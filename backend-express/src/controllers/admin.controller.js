function getAdminHealth(_request, response) {
  return response.status(200).json({ status: 'success', message: 'Administrator access granted.' });
}

module.exports = { getAdminHealth };
