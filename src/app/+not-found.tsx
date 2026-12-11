import { Redirect } from 'expo-router';
import type { ReactElement } from 'react';

// Unknown addresses (including the web preview's own page address) go to the start of the app.
const NotFound = (): ReactElement => <Redirect href="/" />;

export default NotFound;
