package com.mysticarsenal.awaken;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.boss.MysticBoss;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.event.entity.living.LivingDeathEvent;
import net.minecraftforge.event.entity.living.LivingHurtEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class AwakeningEvents {

    /** Moi sat thuong nguoi choi gay ra khi cam vu khi cua mod (ke ca chieu thuc) duoc nhan theo cap. */
    @SubscribeEvent(priority = EventPriority.HIGH)
    public static void onHurt(LivingHurtEvent event) {
        if (!(event.getSource().getEntity() instanceof Player player) || player.level().isClientSide) return;
        ItemStack stack = player.getMainHandItem();
        if (!Awakening.isWeapon(stack)) return;
        float mult = Awakening.damageMultiplier(stack);
        // PvP: phan thuong thuc tinh chi tinh mot nua khi danh nguoi choi
        if (event.getEntity() instanceof Player) mult = 1.0F + (mult - 1.0F) * 0.5F;
        if (stack.getItem() instanceof com.mysticarsenal.item.BloodBladeItem && com.mysticarsenal.item.BloodBladeItem.inFrenzy(player)) mult *= 1.4F;
        if (PvpSkills.isMarkedBy(event.getEntity(), player)) mult *= 1.25F;
        event.setAmount(event.getAmount() * mult);
    }

    @SubscribeEvent
    public static void onKill(LivingDeathEvent event) {
        if (!(event.getSource().getEntity() instanceof Player player) || player.level().isClientSide) return;
        if (event.getEntity() instanceof ArmorStand || event.getEntity() == player) return;
        ItemStack stack = player.getMainHandItem();
        if (!Awakening.isWeapon(stack)) return;
        Awakening.addKills(player, stack, event.getEntity() instanceof MysticBoss ? 50 : 1);
    }

    private AwakeningEvents() {}
}
