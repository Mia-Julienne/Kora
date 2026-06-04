const DATABASE_UNAVAILABLE_MESSAGE = 'Database connection unavailable. Please try again in a moment.';

const getRootCause = (error) => {
  let current = error;

  while (current?.cause) {
    current = current.cause;
  }

  return current || error;
};

const isDatabaseConnectionError = (error) => {
  const rootCause = getRootCause(error);
  const details = [
    error?.name,
    rootCause?.name,
    error?.code,
    rootCause?.code,
    error?.message,
    rootCause?.message,
    error?.reason?.type,
  ]
    .filter(Boolean)
    .join(' ');

  return /Mongo(ServerSelection|Network)|MongooseServerSelection|ReplicaSetNoPrimary|SSL|TLS|ECONNRESET|ETIMEDOUT|ENOTFOUND/i.test(details);
};

const summarizeMongoError = (error) => {
  const rootCause = getRootCause(error);
  return `${error?.name || 'MongoError'}: ${rootCause?.message || error?.message || 'unknown database error'}`;
};

const logRouteError = (label, error) => {
  if (isDatabaseConnectionError(error)) {
    console.error(`${label}: ${summarizeMongoError(error)}`);
    return;
  }

  console.error(`${label}:`, error);
};

const sendDatabaseError = (res) => {
  return res.status(503).json({ error: DATABASE_UNAVAILABLE_MESSAGE });
};

module.exports = {
  DATABASE_UNAVAILABLE_MESSAGE,
  isDatabaseConnectionError,
  logRouteError,
  sendDatabaseError,
};
