export type CognitoSettings = { userPoolId: string; clientId: string; hostedOrigin: string };
export function endpoints(settings: CognitoSettings) {
  const pool = /^([a-z]{2}(?:-[a-z0-9]+)+-\d+)_[A-Za-z0-9]+$/.exec(settings.userPoolId);
  const origin = new URL(settings.hostedOrigin);
  if (!pool || !/^[a-z0-9]+$/.test(settings.clientId) ||
      origin.protocol !== 'https:' || origin.origin !== settings.hostedOrigin ||
      !origin.hostname.endsWith('.auth.' + pool[1] + '.amazoncognito.com')) {
    throw new Error('Invalid Cognito configuration');
  }
  return {
    issuer: 'https://cognito-idp.' + pool[1] + '.amazonaws.com/' + settings.userPoolId,
    origin: origin.origin,
  };
}
