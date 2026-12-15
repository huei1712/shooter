package com.mysticarsenal.event;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.item.DragonFangItem;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.IntArrayTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingFallEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.util.Arrays;

/** Cu luot cua Long Nha Dao: chem va dot moi quai tren duong luot. */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class DashEvents {
    private static final float DASH_DAMAGE = 20.0F;

    @SubscribeEvent
    public static void onPlayerTick(TickEvent.PlayerTickEvent event) {
        if (event.phase != TickEvent.Phase.END || event.player.level().isClientSide) return;
        Player player = event.player;
        CompoundTag data = player.getPersistentData();
        if (!data.contains(DragonFangItem.DASH_TAG)) return;
        CompoundTag tag = data.getCompound(DragonFangItem.DASH_TAG);
        long age = player.level().getGameTime() - tag.getLong("time");
        if (age > DragonFangItem.DASH_TICKS + 20) {
            data.remove(DragonFangItem.DASH_TAG);
            return;
        }
        player.resetFallDistance();
        if (age > DragonFangItem.DASH_TICKS) return;

        ServerLevel level = (ServerLevel) player.level();
        int[] hit = tag.getIntArray("hit");
        for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, player.getBoundingBox().inflate(1.8),
                e -> e != player && e.isAlive() && !(e instanceof ArmorStand) && !player.isAlliedTo(e)
                        && !(e instanceof TamableAnimal t && t.isOwnedBy(player)))) {
            if (Arrays.stream(hit).anyMatch(id -> id == e.getId())) continue;
            e.invulnerableTime = 0;
            e.hurt(player.damageSources().playerAttack(player), DASH_DAMAGE);
            e.setSecondsOnFire(8);
            Vec3 side = e.position().subtract(player.position()).multiply(1, 0, 1);
            side = side.lengthSqr() < 1.0E-4 ? Vec3.ZERO : side.normalize();
            e.setDeltaMovement(side.x * 0.6, 0.4, side.z * 0.6);
            e.hurtMarked = true;
            Vec3 m = e.getBoundingBox().getCenter();
            level.sendParticles(ParticleTypes.SWEEP_ATTACK, m.x, m.y, m.z, 1, 0, 0, 0, 0);
            level.sendParticles(ParticleTypes.LAVA, m.x, m.y, m.z, 4, 0.3, 0.3, 0.3, 0);
            hit = Arrays.copyOf(hit, hit.length + 1);
            hit[hit.length - 1] = e.getId();
        }
        tag.put("hit", new IntArrayTag(hit));
        // Vet lua phia sau nguoi choi (khong che tam nhin)
        Vec3 p = player.position().subtract(player.getDeltaMovement().multiply(1.2, 0, 1.2));
        level.sendParticles(ParticleTypes.FLAME, p.x, p.y + 0.9, p.z, 8, 0.35, 0.5, 0.35, 0.02);
        level.sendParticles(ParticleTypes.DRAGON_BREATH, p.x, p.y + 0.9, p.z, 6, 0.3, 0.4, 0.3, 0.01);
        level.sendParticles(ParticleTypes.SMALL_FLAME, p.x, p.y + 0.2, p.z, 6, 0.4, 0.05, 0.4, 0.0);
    }

    @SubscribeEvent
    public static void onFall(LivingFallEvent event) {
        if (event.getEntity() instanceof Player player && player.getPersistentData().contains(DragonFangItem.DASH_TAG)) {
            event.setCanceled(true);
        }
    }

    private DashEvents() {}
}
