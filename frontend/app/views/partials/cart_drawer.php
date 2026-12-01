<?php
/** @var array $store */
?>
<aside class="cart-drawer" id="cartDrawer" aria-hidden="true">
    <div class="cart-backdrop" data-close-cart></div>
    <div class="cart-panel">
        <div class="cart-head">
            <div>
                <h3>Seu pedido</h3>
                <p class="muted small">Loja: <?= e($store['name']) ?></p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-close-cart>Fechar</button>
        </div>

        <div class="cart-items" data-cart-items></div>

        <div class="cart-footer">
            <div class="field">
                <label for="cartCustomerName">Seu nome</label>
                <input id="cartCustomerName" type="text" placeholder="Como devemos te chamar?" data-cart-customer>
            </div>
            <div class="field">
                <label for="cartNote">Observações (entrega, pagamento, tamanho...)</label>
                <textarea id="cartNote" rows="2" placeholder="Ex: Entregar no Centro, pagamento via Pix" data-cart-note></textarea>
            </div>

            <div class="cart-summary">
                <span>Total estimado</span>
                <strong data-cart-total>R$ 0,00</strong>
            </div>

            <button type="button" class="btn btn-whatsapp btn-block btn-lg" data-send-whatsapp>
                Enviar pedido no WhatsApp
            </button>
        </div>
    </div>
</aside>
