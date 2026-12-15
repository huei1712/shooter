package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.item.Tier;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import com.mysticarsenal.entity.PhantomEchoEntity;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Kiem Bong Ma: moi don danh trung de lai mot bong ma cua nguoi choi.
 * Sau 2 giay, bong ma chem lai muc tieu mot lan nua.
 */
public class PhantomBladeItem extends SwordItem implements MysticWeapon {
    public static final int MAX_ECHOES_PER_PLAYER = 6;

    public PhantomBladeItem(Tier tier, int damage, float speed, Properties props) {
        super(tier, damage, speed, props);
    }

    @Override
    public boolean hurtEnemy(ItemStack stack, LivingEntity target, LivingEntity attacker) {
        Level level = attacker.level();
        if (!level.isClientSide && attacker instanceof Player player) {
            long active = level.getEntitiesOfClass(PhantomEchoEntity.class,
                    player.getBoundingBox().inflate(48), e -> player.getUUID().equals(e.getOwnerId())).size();
            if (active < MAX_ECHOES_PER_PLAYER) {
                float damage = getDamage() + 1.0F;
                PhantomEchoEntity echo = new PhantomEchoEntity(level, player, target, stack.copyWithCount(1), damage);
                level.addFreshEntity(echo);
                level.playSound(null, player.getX(), player.getY(), player.getZ(),
                        SoundEvents.ALLAY_ITEM_TAKEN, SoundSource.PLAYERS, 0.6F, 0.5F);
            }
        }
        return super.hurtEnemy(stack, target, attacker);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.phantom_blade.desc1").withStyle(ChatFormatting.DARK_PURPLE));
        tooltip.add(Component.translatable("item.mysticarsenal.phantom_blade.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }
}
