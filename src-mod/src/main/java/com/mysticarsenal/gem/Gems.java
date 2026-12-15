package com.mysticarsenal.gem;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.awaken.Awakening;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.StringTag;
import net.minecraft.nbt.Tag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.event.AnvilUpdateEvent;
import net.minecraftforge.event.entity.living.LivingHurtEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

import java.util.ArrayList;
import java.util.List;

/**
 * Ngoc khảm: dat vu khi o o trai cua de, ngoc o o phai -> vu khi co them ngoc.
 * Moi vu khi 2 o (3 o khi da Thuc Tinh). Ngoc da khảm khong go ra duoc.
 */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class Gems {
    public static final String TAG = "MysticGems";

    public static List<GemType> list(ItemStack stack) {
        List<GemType> out = new ArrayList<>();
        if (stack.getTag() == null) return out;
        ListTag l = stack.getTag().getList(TAG, Tag.TAG_STRING);
        for (int i = 0; i < l.size(); i++) {
            GemType g = GemType.byId(l.getString(i));
            if (g != null) out.add(g);
        }
        return out;
    }

    public static int slots(ItemStack stack) {
        return Awakening.isAwakened(stack) ? 3 : 2;
    }

    @SubscribeEvent
    public static void onAnvil(AnvilUpdateEvent event) {
        ItemStack weapon = event.getLeft();
        if (!Awakening.isWeapon(weapon) || !(event.getRight().getItem() instanceof GemItem gem)) return;
        if (list(weapon).size() >= slots(weapon)) return;
        ItemStack out = weapon.copy();
        ListTag l = out.getOrCreateTag().getList(TAG, Tag.TAG_STRING);
        l.add(StringTag.valueOf(gem.type.id));
        out.getOrCreateTag().put(TAG, l);
        event.setOutput(out);
        event.setCost(5);
        event.setMaterialCost(1);
    }

    @SubscribeEvent(priority = EventPriority.LOW)
    public static void onHurt(LivingHurtEvent event) {
        if (!(event.getSource().getEntity() instanceof Player player) || player.level().isClientSide) return;
        LivingEntity target = event.getEntity();
        if (target == player) return;
        List<GemType> gems = list(player.getMainHandItem());
        if (gems.isEmpty()) return;
        ServerLevel level = (ServerLevel) player.level();
        float amount = event.getAmount();
        boolean pvp = target instanceof Player;
        for (GemType g : gems) {
            switch (g) {
                case BLOOD -> player.heal(amount * (pvp ? 0.05F : 0.10F));
                case EMBER -> target.setSecondsOnFire(pvp ? 2 : 4);
                case FROST -> {
                    target.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 60, 1));
                    target.setTicksFrozen(Math.min(target.getTicksFrozen() + 60, 300));
                }
                case STORM -> {
                    if (level.random.nextFloat() < 0.2F) {
                        amount += pvp ? 4.0F : 8.0F;
                        level.sendParticles(ParticleTypes.ELECTRIC_SPARK, target.getX(), target.getY(1.0), target.getZ(), 20, 0.3, 0.6, 0.3, 0.2);
                        level.playSound(null, target.blockPosition(), SoundEvents.LIGHTNING_BOLT_IMPACT, SoundSource.PLAYERS, 0.6F, 1.6F);
                    }
                }
                case VENOM -> target.addEffect(new MobEffectInstance(MobEffects.POISON, 80, 1));
                case FURY -> {
                    if (level.random.nextFloat() < 0.15F) {
                        amount *= pvp ? 1.4F : 1.8F;
                        level.sendParticles(ParticleTypes.CRIT, target.getX(), target.getY(1.0), target.getZ(), 25, 0.4, 0.6, 0.4, 0.3);
                    }
                }
            }
        }
        event.setAmount(amount);
    }

    private Gems() {}
}
