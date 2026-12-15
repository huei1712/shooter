package com.mysticarsenal.armor;

import com.mysticarsenal.Element;
import com.mysticarsenal.MysticArsenal;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.enchantment.FrostWalkerEnchantment;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingHurtEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/**
 * Hieu ung bo giap:
 * Hoa Nguc: mien nhiem lua/dung nham, +Suc manh, ke danh bi dot chay.
 * Bang Hai: tho duoi nuoc, boi nhanh, di tren nuoc dong bang, ke danh bi lam cham + dong bang.
 * Moc Linh: hoi mau lien tuc, mien doc/heo, ke danh bi trung doc.
 */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class ArmorEvents {

    private static void effect(Player p, net.minecraft.world.effect.MobEffect e, int amp) {
        p.addEffect(new MobEffectInstance(e, 60, amp, true, false, true));
    }

    @SubscribeEvent
    public static void onPlayerTick(TickEvent.PlayerTickEvent event) {
        if (event.phase != TickEvent.Phase.END || event.player.level().isClientSide) return;
        Player p = event.player;
        if (ElementArmorItem.hasFullSet(p, Element.FROST)) {
            if (p.onGround()) FrostWalkerEnchantment.onEntityMoved(p, p.level(), p.blockPosition(), 2);
            p.setTicksFrozen(0);
        }
        if (p.tickCount % 20 != 0) return;
        if (ElementArmorItem.hasFullSet(p, Element.FIRE)) {
            effect(p, MobEffects.FIRE_RESISTANCE, 0);
            effect(p, MobEffects.DAMAGE_BOOST, 0);
        }
        if (ElementArmorItem.hasFullSet(p, Element.FROST)) {
            effect(p, MobEffects.WATER_BREATHING, 0);
            if (p.isInWater()) effect(p, MobEffects.DOLPHINS_GRACE, 0);
            effect(p, MobEffects.MOVEMENT_SPEED, 0);
        }
        if (ElementArmorItem.hasFullSet(p, Element.NATURE)) {
            effect(p, MobEffects.REGENERATION, 0);
            p.removeEffect(MobEffects.POISON);
            p.removeEffect(MobEffects.WITHER);
        }
    }

    @SubscribeEvent
    public static void onHurt(LivingHurtEvent event) {
        if (!(event.getEntity() instanceof Player p) || p.level().isClientSide) return;
        if (!(event.getSource().getEntity() instanceof LivingEntity attacker) || attacker == p) return;
        ServerLevel level = (ServerLevel) p.level();
        if (ElementArmorItem.hasFullSet(p, Element.FIRE)) {
            attacker.setSecondsOnFire(5);
            level.sendParticles(ParticleTypes.FLAME, attacker.getX(), attacker.getY(0.5), attacker.getZ(), 10, 0.3, 0.5, 0.3, 0.02);
        }
        if (ElementArmorItem.hasFullSet(p, Element.FROST)) {
            attacker.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 80, 2));
            attacker.setTicksFrozen(Math.min(attacker.getTicksFrozen() + 100, 300));
            level.sendParticles(ParticleTypes.SNOWFLAKE, attacker.getX(), attacker.getY(0.5), attacker.getZ(), 12, 0.3, 0.5, 0.3, 0.02);
        }
        if (ElementArmorItem.hasFullSet(p, Element.NATURE)) {
            attacker.addEffect(new MobEffectInstance(MobEffects.POISON, 80, 1));
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, attacker.getX(), attacker.getY(0.5), attacker.getZ(), 8, 0.3, 0.5, 0.3, 0.02);
        }
    }

    private ArmorEvents() {}
}
