package com.mysticarsenal.client;

import com.mysticarsenal.ModSounds;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.boss.FireBoss;
import com.mysticarsenal.boss.IceBoss;
import com.mysticarsenal.boss.MysticBoss;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.Mob;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.util.Comparator;

/** Nhac danh boss: phat khi o gan boss cua mod (48 block), tu nho dan va tat khi boss chet hoac di xa. */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID, value = Dist.CLIENT)
public final class BossMusic {
    private static Track current;

    static class Track extends AbstractTickableSoundInstance {
        final Mob boss;
        private boolean fading;

        Track(SoundEvent sound, Mob boss) {
            super(sound, SoundSource.MUSIC, RandomSource.create());
            this.boss = boss;
            this.looping = true;
            this.delay = 0;
            this.volume = 0.01F;
            this.relative = true;
            this.attenuation = SoundInstance.Attenuation.NONE;
        }

        void fadeOut() {
            fading = true;
        }

        @Override
        public void tick() {
            Minecraft mc = Minecraft.getInstance();
            boolean gone = boss.isRemoved() || !boss.isAlive() || mc.player == null || mc.player.distanceToSqr(boss) > 64 * 64;
            if (gone || fading) {
                volume -= 0.02F;
                if (volume <= 0.0F) stop();
            } else {
                volume = Math.min(1.0F, volume + 0.04F);
            }
        }
    }

    @SubscribeEvent
    public static void tick(TickEvent.ClientTickEvent event) {
        if (event.phase != TickEvent.Phase.END) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc.level == null || mc.player == null) {
            current = null;
            return;
        }
        Mob boss = mc.level.getEntitiesOfClass(Mob.class, mc.player.getBoundingBox().inflate(48),
                        e -> e instanceof MysticBoss && e.isAlive())
                .stream().min(Comparator.comparingDouble(e -> e.distanceToSqr(mc.player))).orElse(null);
        boolean playing = current != null && !current.isStopped() && mc.getSoundManager().isActive(current);
        if (boss != null && (!playing || current.boss != boss)) {
            if (playing) current.fadeOut();
            SoundEvent sound = boss instanceof FireBoss ? ModSounds.BOSS_FIRE.get()
                    : boss instanceof IceBoss ? ModSounds.BOSS_FROST.get() : ModSounds.BOSS_NATURE.get();
            current = new Track(sound, boss);
            mc.getSoundManager().play(current);
        }
        if (current != null && !current.isStopped()) {
            mc.getMusicManager().stopPlaying(); // tat nhac nen vanilla khi dang danh boss
        }
    }

    private BossMusic() {}
}
