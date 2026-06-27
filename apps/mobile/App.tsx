import { useFonts, Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold } from '@expo-google-fonts/nunito'
import { setAuthToken } from './src/services/api-client'
import RootNavigator from './src/navigation/RootNavigator'

// TODO: replace with real auth flow (login/register screens)
setAuthToken('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJhYWZkOTU3Zi0yM2NkLTQ5MjItOTNmOS1hZjIwN2ZkMjYwODYiLCJlbWFpbCI6InJlZ3VsYXJseTVrLTRkYXlAdGVzdC5jb20iLCJpYXQiOjE3ODI1MzAzMzB9.S4qGUFuMp_XAyi3t6kR96CojH4Iv6dVheO3awvn-mYk')

export default function App() {
  const [fontsLoaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold })
  if (!fontsLoaded) return null
  return <RootNavigator />
}
