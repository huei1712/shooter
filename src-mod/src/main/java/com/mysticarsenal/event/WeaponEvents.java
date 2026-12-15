package com.mysticarsenal.event;

import net.minecraft.ChatFormatting;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.entity.living.LivingDamageEvent;
import net.minecraftforge.event.entity.living.LivingDeathEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import org.joml.Vector3f;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.item.BloodBladeItem;
import com.mysticarsenal.item.SoulScytheItem;

@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class WeaponEvents {
    private static final DustParticleOptions BLOOD = new DustParticleOptions(new Vector3f(0.75F, 0.02F, 0.08F), 1.0F);

    /** Luoi Hai Linh Hon: giet quai bang don danh truc tiep -> them 1 linh hon. Kiem Huyet: giet quai hoi 4 mau. */
    @SubscribeEvent
    public static void onDeath(LivingDeathEvent event) {
        if (!(event.getSource().getDirectEntity() instanceof Player player) || player.level().isClientSide) return;
        ItemStack stack = player.getMainHandItem();
        if (stack.getItem() instanceof BloodBladeItem) {
            player.heal(4.0F);
            BloodBladeItem.feed(stack);
            return;
        }
        if (!(stack.getItem() instanceof SoulScytheItem)) return;
        LivingEntity victim = event.getEntity();
        int souls = SoulScytheItem.getSouls(stack);
        if (souls >= SoulScytheItem.MAX_SOULS) return;
        int gain = victim instanceof Player ? 3 : 1;
        SoulScytheItem.setSouls(stack, souls + gain);
        player.displayClientMessage(Component.translatable("msg.mysticarsenal.souls", Math.min(souls + gain, SoulScytheItem.MAX_SOULS), SoulScytheItem.MAX_SOULS)
                .withStyle(ChatFormatting.AQUA), true);
        ServerLevel level = (ServerLevel) player.level();
        Vec3 a = victim.getBoundingBox().getCenter();
        Vec3 b = player.position().add(0, 1.0, 0);
        for (int i = 0; i <= 10; i++) {
            Vec3 p = a.add(b.subtract(a).scale(i / 10.0));
            level.sendParticles(ParticleTypes.SOUL_FIRE_FLAME, p.x, p.y + Math.sin(i / 10.0 * Math.PI) * 0.6, p.z, 1, 0.02, 0.02, 0.02, 0.0);
        }
        level.sendParticles(ParticleTypes.SOUL, a.x, a.y, a.z, 6, 0.3, 0.3, 0.3, 0.03);
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.SOUL_ESCAPE, SoundSource.PLAYERS, 1.5F, 1.0F);
    }

    /** Kiem Huyet Nguyen: hut 25% sat thuong thanh mau va "cho kiem an". */
    @SubscribeEvent
    public static void onDamage(LivingDamageEvent event) {
        if (!(event.getSource().getDirectEntity() instanceof Player player) || player.level().isClientSide) return;
        if (event.getEntity() == player) return;
        ItemStack stack = player.getMainHandItem();
        if (!(stack.getItem() instanceof BloodBladeItem)) return;
        boolean pvp = event.getEntity() instanceof Player;
        float steal = BloodBladeItem.inFrenzy(player) ? (pvp ? 0.35F : 0.6F) : (pvp ? 0.2F : 0.4F);
        player.heal(event.getAmount() * steal + (com.mysticarsenal.awaken.PvpSkills.isMarkedBy(event.getEntity(), player) ? 2.0F : 0.0F));
        BloodBladeItem.feed(stack);
        ServerLevel level = (ServerLevel) player.level();
        Vec3 a = event.getEntity().getBoundingBox().getCenter();
        Vec3 b = player.position().add(0, 1.0, 0);
        for (int i = 0; i <= 8; i++) {
            Vec3 p = a.add(b.subtract(a).scale(i / 8.0));
            level.sendParticles(BLOOD, p.x, p.y, p.z, 2, 0.08, 0.08, 0.08, 0.0);
        }
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.HONEY_DRINK, SoundSource.PLAYERS, 0.6F, 0.6F);
    }

    private WeaponEvents() {}
}
