import steamworks from 'steamworks.js'

export function relaunch(appId: number): boolean {
    return steamworks.restartAppIfNecessary(appId)
}

export async function checkClient(appId: number) {
    const client = steamworks.init(appId)
    steamworks.electronEnableSteamOverlay()
    const name: string = client.localplayer.getName()
    const id: bigint = client.localplayer.getSteamId().steamId64
    const ticket = await client.auth.getSessionTicketWithSteamId(id)
    const bytes: Buffer = ticket.getBytes()
    ticket.cancel()
    const score: number | null = client.stats.getInt('GAMES_WON')
    const stored: boolean[] = [client.stats.setInt('GAMES_WON', 1), client.stats.store(), client.stats.resetAll(true)]
    const achievement: boolean[] = [client.achievement.activate('a'), client.achievement.isActivated('a'), client.achievement.clear('a')]
    const installed: boolean = client.apps.isAppInstalled(appId)
    return { name, id, hex: bytes.toString('hex'), score, stored, achievement, installed }
}
